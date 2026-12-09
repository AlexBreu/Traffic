import { describe, expect, it } from 'vitest';
import { createLine, lineConfig, lineMetrics, nominalCycle, runLine, stepLine, LINE_DT, type LineConfig } from '../src/sim';

/**
 * Línea de ejemplo (genérica, NO es una ruta real): circuito de 6 km con 12 paradas cada 500 m.
 * Las tolerancias de estas pruebas se declararon antes de ajustar ningún parámetro del motor.
 */
type Input = Parameters<typeof createLine>[0];
const STOPS = Array.from({ length: 12 }, (_, i) => ({ x: i * 500, demand: 1, alight: 0.25 }));
const BASE: Input = { length: 6000, stops: STOPS, buses: 6, speed: 8, capacity: 80 };
const HOUR = 3600;

function run(input: Input, seed = 1, seconds = 2 * HOUR) {
  const line = createLine(input, seed);
  runLine(line, seconds);
  return line;
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Línea regulada: retención con holgura (1,2 × intervalo nominal de esa flota) en una de cada tres paradas. */
const regulated = (input: Input): Input => ({
  ...input,
  hold: { headway: (1.2 * nominalCycle(input)) / input.buses },
  stops: input.stops.map((s, i) => ({ ...s, control: i % 3 === 0 })),
});

describe('línea: base', () => {
  it('(5) misma semilla = mismos resultados; otra semilla = otros', () => {
    expect(lineMetrics(run(BASE, 7))).toEqual(lineMetrics(run(BASE, 7)));
    expect(lineMetrics(run(BASE, 7)).meanWait).not.toBe(lineMetrics(run(BASE, 8)).meanWait);
  });

  it('el paso es fijo y el tiempo cuenta pasos enteros', () => {
    const line = createLine(BASE, 1);
    runLine(line, 10);
    expect(line.ticks).toBe(10 / LINE_DT);
    expect(line.time).toBeCloseTo(10, 9);
  });

  it('(6) un solo autobús y demanda nula: no hay pasajeros y pasa una vez por vuelta', () => {
    const input: Input = { ...BASE, buses: 1, stops: STOPS.map((s) => ({ ...s, demand: 0 })) };
    const m = lineMetrics(run(input, 1, 3 * HOUR));
    expect(m.generated).toBe(0);
    expect(m.boarded).toBe(0);
    expect(m.waiting).toBe(0);
    expect(m.meanWait).toBe(0);
    expect(m.leftBehind).toBe(0);
    // Vuelta = 6000/8 + 12 paradas × tiempo de puertas.
    const cycle = 6000 / 8 + 12 * lineConfig(input).doorTime;
    expect(nominalCycle(input)).toBeCloseTo(cycle, 6);
    expect(m.headwayMean).toBeCloseTo(cycle, 0);
    expect(m.headwayCv).toBeLessThan(0.005);
    expect(m.unitHours).toBeCloseTo(3, 6);
  });

  it('las llegadas de pasajeros no dependen de los autobuses ni de los controles', () => {
    const a = lineMetrics(run(BASE, 3));
    const b = lineMetrics(run({ ...BASE, buses: 9, hold: { headway: 120 }, stops: STOPS.map((s) => ({ ...s, control: true })) }, 3));
    expect(b.generated).toBe(a.generated);
    // 12 paradas × 1 pasajero/min × 120 min = 1440 esperados (Poisson: ±4 desviaciones ≈ ±152).
    expect(Math.abs(a.generated - 1440)).toBeLessThan(152);
  });

  it('los autobuses nunca se adelantan ni se enciman', () => {
    const line = createLine({ ...BASE, delays: [{ bus: 0, t: 60, seconds: 120 }] }, 2);
    const cfg: LineConfig = line.cfg;
    const order = () => {
      const ids = [...line.buses].sort((p, q) => p.x - q.x).map((b) => b.id);
      const k = ids.indexOf(0);
      return [...ids.slice(k), ...ids.slice(0, k)].join(',');
    };
    const first = order();
    for (let i = 0; i < (2 * HOUR) / LINE_DT; i++) {
      stepLine(line);
      if (i % 20 === 0) {
        expect(order()).toBe(first);
        const xs = line.buses.map((b) => b.x).sort((p, q) => p - q);
        for (let k = 0; k < xs.length; k++) {
          const gap = k + 1 < xs.length ? xs[k + 1] - xs[k] : xs[0] + cfg.length - xs[k];
          expect(gap).toBeGreaterThan(cfg.minGap - 1e-6);
        }
      }
    }
  });
});

describe('línea: teoría de la espera', () => {
  // Sin dependencia de la demanda: subir y bajar no toman tiempo, así que el tiempo de parada es fijo.
  const fixed: Input = { ...BASE, boardTime: 0, alightTime: 0, warmup: 600 };

  it('(1) sin variabilidad ni dependencia de la demanda: intervalos regulares y espera ≈ H/2', () => {
    const H = nominalCycle(fixed) / 6;
    expect(lineConfig(fixed).headway).toBeCloseTo(H, 6);
    // Llegadas regulares (sin azar). Tolerancias declaradas: CV < 0,01; espera dentro del 5 % de H/2.
    const m = lineMetrics(run({ ...fixed, arrivals: 'regular', stops: STOPS.map((s) => ({ ...s, demand: 1.3 })) }));
    expect(m.headwayCv).toBeLessThan(0.01);
    expect(m.headwayMean).toBeCloseTo(H, 0);
    expect(m.bunchedPct).toBe(0);
    expect(Math.abs(m.meanWait - H / 2) / (H / 2)).toBeLessThan(0.05);
    // Con llegadas de Poisson los intervalos siguen regulares y la espera sigue ≈ H/2 (5 %).
    const p = lineMetrics(run(fixed));
    expect(p.headwayCv).toBeLessThan(0.01);
    expect(Math.abs(p.meanWait - H / 2) / (H / 2)).toBeLessThan(0.05);
  });

  it('(2) con llegadas al azar e intervalos irregulares: espera ≈ (H/2)(1 + CV²)', () => {
    // Tiempo de parada dependiente de la demanda (valores por defecto) y una perturbación: los intervalos se desordenan.
    // Tolerancia declarada: 10 % en el promedio de 5 semillas. La fórmula usa los intervalos entre SALIDAS y la espera
    // se mide hasta SUBIR (antes de la salida), así que se espera un sesgo pequeño hacia abajo en quienes subieron;
    // contar a quienes siguen esperando al final lo empuja hacia arriba.
    // Capacidad amplia (1000): la fórmula supone que todos suben al primer autobús que pasa. Con la capacidad por
    // defecto (80) la línea sin control se amontona tanto que hay pasajeros que no caben (primera versión de esta prueba).
    const ms = [1, 2, 3, 4, 5].map((seed) => lineMetrics(run({ ...BASE, capacity: 1000, warmup: 900, delays: [{ bus: 0, t: 30, seconds: 90 }] }, seed, 3 * HOUR)));
    for (const m of ms) {
      expect(m.leftBehind).toBe(0);
      expect(m.headwayCv).toBeGreaterThan(0.2);
    }
    const theory = (m: (typeof ms)[number]) => (m.headwayMean / 2) * (1 + m.headwayCv ** 2);
    expect(Math.abs(mean(ms.map((m) => m.meanWait / theory(m))) - 1)).toBeLessThan(0.1);
    expect(Math.abs(mean(ms.map((m) => m.meanWaitBoarded / theory(m))) - 1)).toBeLessThan(0.1);
  });
});

describe('línea: amontonamiento y controles', () => {
  const perturbed: Input = { ...BASE, delays: [{ bus: 0, t: 30, seconds: 90 }] };
  const H = nominalCycle(BASE) / 6;
  const held: Input = { ...perturbed, hold: { headway: H }, stops: STOPS.map((s, i) => ({ ...s, control: i % 3 === 0 })) };

  it('(3) sin control el CV de los intervalos crece con el tiempo; la retención lo reduce', () => {
    const cvs = [1, 2, 3, 4, 5].map((seed) => {
      const free = run(perturbed, seed, 3 * HOUR);
      const early = lineMetrics(free, 0, HOUR).headwayCv;
      const late = lineMetrics(free, 2 * HOUR, 3 * HOUR).headwayCv;
      const ctl = lineMetrics(run(held, seed, 3 * HOUR), 2 * HOUR, 3 * HOUR);
      return { early, late, held: ctl.headwayCv, bunchedFree: lineMetrics(free, 2 * HOUR, 3 * HOUR).bunchedPct, bunchedHeld: ctl.bunchedPct };
    });
    for (const c of cvs) {
      expect(c.late).toBeGreaterThan(c.early);
      expect(c.held).toBeLessThan(c.late);
    }
    expect(mean(cvs.map((c) => c.late))).toBeGreaterThan(0.5);
    expect(mean(cvs.map((c) => c.held))).toBeLessThan(0.5 * mean(cvs.map((c) => c.late)));
    expect(mean(cvs.map((c) => c.bunchedHeld))).toBeLessThan(mean(cvs.map((c) => c.bunchedFree)));
  });

  it('la retención baja la espera, pero cuesta tiempo a quienes van a bordo', () => {
    const free = [1, 2, 3, 4, 5].map((s) => lineMetrics(run(perturbed, s, 3 * HOUR)));
    const ctl = [1, 2, 3, 4, 5].map((s) => lineMetrics(run(held, s, 3 * HOUR)));
    expect(mean(ctl.map((m) => m.meanWait))).toBeLessThan(mean(free.map((m) => m.meanWait)));
    expect(mean(free.map((m) => m.heldPassengerSeconds))).toBe(0);
    expect(mean(ctl.map((m) => m.heldPassengerSeconds))).toBeGreaterThan(0);
  });

  it('retención sin holgura no basta a la larga; con holgura estabiliza y hace más lento el viaje', () => {
    // Hallazgo anotado en SPEC: con umbral = intervalo nominal (sin holgura) el CV vuelve a crecer en la tercera hora
    // en varias semillas; con 1,2 × el intervalo queda regular, a cambio de una vuelta más larga.
    const tight = [1, 2, 3, 4, 5].map((s) => run(held, s, 3 * HOUR));
    const slack = [1, 2, 3, 4, 5].map((s) => run(regulated(perturbed), s, 3 * HOUR));
    const lateCv = (ls: typeof tight) => mean(ls.map((l) => lineMetrics(l, 2 * HOUR, 3 * HOUR).headwayCv));
    for (const l of slack) expect(lineMetrics(l, 2 * HOUR, 3 * HOUR).headwayCv).toBeLessThan(0.15);
    expect(lateCv(slack)).toBeLessThan(lateCv(tight));
    expect(mean(slack.map((l) => lineMetrics(l).headwayMean))).toBeGreaterThan(1.1 * H);
    expect(mean(slack.map((l) => lineMetrics(l).meanOnboard))).toBeGreaterThan(mean(tight.map((l) => lineMetrics(l, 0, HOUR).meanOnboard)));
  });

  it('más unidades: menos espera y más costo operativo (línea regulada)', () => {
    const few = lineMetrics(run(regulated({ ...BASE, buses: 4 })));
    const many = lineMetrics(run(regulated({ ...BASE, buses: 8 })));
    expect(many.meanWait).toBeLessThan(0.6 * few.meanWait);
    expect(few.unitHours).toBeCloseTo(8, 6);
    expect(many.unitHours).toBeCloseTo(16, 6);
  });

  it('sin regulación, duplicar la flota no reduce la espera a la mitad (se amontonan)', () => {
    // Hallazgo: la primera versión de esta prueba esperaba «más unidades = menos espera» sin control y falló
    // (semilla 1, 2 h: 8 unidades 432 s, 4 unidades 367 s). H/2 predice la mitad; el amontonamiento se lo come.
    const wait = (buses: number, from: number, to: number) => mean([1, 2, 3, 4, 5].map((s) => lineMetrics(run({ ...BASE, buses }, s), from, to).meanWait));
    // En la primera media hora, antes de amontonarse, sí: más unidades = menos espera.
    expect(wait(8, 0, 1800)).toBeLessThan(0.7 * wait(4, 0, 1800));
    expect(wait(8, 0, 2 * HOUR)).toBeGreaterThan(0.7 * wait(4, 0, 2 * HOUR));
  });

  it('capacidad: con unidades chicas hay pasajeros que no caben', () => {
    const big = lineMetrics(run(regulated(BASE)));
    const small = lineMetrics(run(regulated({ ...BASE, capacity: 6 })));
    expect(big.leftBehind).toBe(0);
    expect(small.leftBehind).toBeGreaterThan(0);
    expect(small.meanWait).toBeGreaterThan(big.meanWait);
  });

  it('tope de tiempo de parada: deja gente abajo y acorta la vuelta', () => {
    const free = lineMetrics(run(perturbed));
    const capped = lineMetrics(run({ ...perturbed, maxDwell: 8 }));
    expect(free.cutOff).toBe(0);
    expect(capped.cutOff).toBeGreaterThan(0);
    expect(capped.headwayMean).toBeLessThan(free.headwayMean);
  });
});

describe('línea: autobús descompuesto', () => {
  // Avería a los 30 min entre dos paradas (x = 3250 m). Los tiempos son parámetros de prueba, no datos de ninguna ciudad.
  // Sobre la línea REGULADA: sin regular, la línea ya está amontonada (cinco unidades detenidas detrás de otra aun sin
  // avería) y las comprobaciones de unidades atascadas no probarían nada.
  const inc = { t0: 1800, x: 3250 };
  const seeds = [1, 2, 3];
  const avg = (incident: Input['incident'] | undefined) => {
    const ms = seeds.map((s) => lineMetrics(run({ ...regulated(BASE), incident }, s)));
    return {
      wait: mean(ms.map((m) => m.meanWait)),
      p95: mean(ms.map((m) => m.p95Wait)),
      stranded: mean(ms.map((m) => m.strandedPassengers)),
      onboard: mean(ms.map((m) => m.meanOnboard)),
      broken: mean(ms.map((m) => m.brokenUnits)),
      blocked: mean(ms.map((m) => m.maxBlocked)),
      hours: mean(ms.map((m) => m.unitHours)),
      turns: mean(ms.map((m) => m.shortTurns)),
    };
  };
  const base = avg(undefined);
  const none = avg(inc);

  it('(4) sin respuesta: sube la espera, la unidad sigue en el carril y las demás quedan atascadas', () => {
    expect(none.wait).toBeGreaterThan(1.5 * base.wait);
    expect(none.p95).toBeGreaterThan(base.p95);
    expect(none.broken).toBe(1);
    expect(base.broken).toBe(0);
    expect(base.blocked).toBe(0);
    // Circuito sin adelantamiento: las otras cinco terminan detrás de la descompuesta.
    expect(none.blocked).toBe(5);
    expect(none.stranded).toBeGreaterThan(0);
  });

  it('(4) grúa: mejor que nada, y mejor cuanto antes despeje', () => {
    const t5 = avg({ ...inc, tow: { clear: 300 } });
    const t15 = avg({ ...inc, tow: { clear: 900 } });
    const t30 = avg({ ...inc, tow: { clear: 1800 } });
    expect(t5.broken).toBe(0);
    expect(t5.wait).toBeLessThan(t15.wait);
    expect(t15.wait).toBeLessThan(t30.wait);
    expect(t30.wait).toBeLessThan(none.wait);
    expect(t5.wait).toBeGreaterThan(base.wait);
    expect(t5.blocked).toBeLessThan(t30.blocked);
    // Los pasajeros de la unidad retirada siguen su viaje en la siguiente que pasa.
    expect(t5.stranded).toBe(0);
  });

  it('(4) unidad de relevo: rescata a los pasajeros varados; no despeja el carril', () => {
    const relief = avg({ ...inc, relief: { arrive: 300, transfer: 60 } });
    expect(relief.stranded).toBe(0);
    expect(relief.broken).toBe(1);
    expect(relief.wait).toBeLessThan(none.wait);
    expect(relief.hours).toBeGreaterThan(none.hours);
    // Relevo más tarde = más tiempo a bordo para los varados.
    const late = avg({ ...inc, relief: { arrive: 1200, transfer: 60 } });
    expect(late.onboard).toBeGreaterThan(relief.onboard);
    // Relevo + grúa es mejor que la grúa sola.
    const both = avg({ ...inc, relief: { arrive: 300, transfer: 60 }, tow: { clear: 900 } });
    expect(both.wait).toBeLessThan(avg({ ...inc, tow: { clear: 900 } }).wait);
  });

  it('(4) retorno corto: los de atrás dan la vuelta y mantienen servicio en parte de la línea', () => {
    const turn = avg({ ...inc, shortTurn: { turnTime: 60 } });
    expect(turn.turns).toBeGreaterThan(0);
    expect(turn.wait).toBeLessThan(none.wait);
    expect(turn.blocked).toBeLessThan(none.blocked);
    // No despeja ni rescata: la unidad sigue en el carril y sus pasajeros siguen varados.
    expect(turn.broken).toBe(1);
    expect(turn.stranded).toBe(none.stranded);
  });
});
