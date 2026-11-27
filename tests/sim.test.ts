import { describe, expect, it } from 'vitest';
import { createWorld, evaluate, getMetrics, inBox, phaseIndex, runFor, step, DT, type LevelJson } from '../src/sim';
import { LEVELS } from '../src/levels';

const level = LEVELS[0];

function run(seed: number, cycle: number, seconds = level.duration) {
  const w = createWorld(level, seed, { cycle });
  runFor(w, seconds);
  return w;
}

describe('determinismo (M1)', () => {
  it('misma semilla = mismas métricas', () => {
    expect(getMetrics(run(7, 50))).toEqual(getMetrics(run(7, 50)));
  });
  it('otra semilla = otras métricas', () => {
    expect(getMetrics(run(7, 50)).meanDelay).not.toBe(getMetrics(run(8, 50)).meanDelay);
  });
  it('repetir pasos en lotes (×1, ×2, ×4) da lo mismo', () => {
    const a = createWorld(level, 3);
    for (let i = 0; i < 3000; i++) step(a);
    const b = createWorld(level, 3);
    for (let k = 0; k < 750; k++) for (let j = 0; j < 4; j++) step(b);
    expect(getMetrics(b)).toEqual(getMetrics(a));
  });
  it('el paso es fijo y el tiempo cuenta pasos enteros', () => {
    const w = createWorld(level, 1);
    runFor(w, 10);
    expect(w.ticks).toBe(100);
    expect(w.time).toBeCloseTo(100 * DT, 9);
    expect(() => step(w, 0.5)).toThrow();
  });
});

describe('seguridad del cruce', () => {
  it.each([20, 40, 60, 120])('nunca hay vehículos de ejes opuestos en la caja (ciclo %i)', (cycle) => {
    const w = createWorld(level, 2, { cycle });
    for (let i = 0; i < 9000; i++) {
      step(w);
      const axes = new Set(inBox(w).map((v) => phaseIndex(level, v.approach)));
      expect(axes.size).toBeLessThanOrEqual(1);
    }
  });
  it('los semáforos de ejes opuestos nunca están en verde a la vez', () => {
    const w = createWorld(level, 2, { cycle: 40 });
    for (let i = 0; i < 3000; i++) {
      step(w);
      const s = w.intersection.signals;
      expect(s.N === 'green' && s.E === 'green').toBe(false);
      expect(s.N).toBe(s.S);
      expect(s.E).toBe(s.W);
    }
  });
  it('los vehículos no se traslapan en su carril', () => {
    const w = createWorld(level, 5, { cycle: 60 });
    for (let i = 0; i < 6000; i++) {
      step(w);
      for (const a of ['N', 'E', 'S', 'W'] as const) {
        const lane = w.lanes[a];
        for (let k = 1; k < lane.length; k++) expect(lane[k - 1].x - lane[k - 1].len).toBeGreaterThan(lane[k].x);
      }
    }
  });
});

describe('calibración del modelo', () => {
  it('flujo de saturación cercano a 1800 veh/h/carril', () => {
    // Una sola rama saturada, verde muy largo: el flujo de descarga es el de saturación.
    const sat: LevelJson = {
      ...level,
      demand: { N: 3000, E: 0, S: 0, W: 0 },
    };
    const w = createWorld(sat, 1, { cycle: 2000 }); // verde N-S ~ 996 s
    runFor(w, 120); // se forma el pelotón
    const c0 = w.stats.crossed;
    runFor(w, 300);
    const flow = ((w.stats.crossed - c0) / 300) * 3600;
    expect(flow).toBeGreaterThan(1500);
    expect(flow).toBeLessThan(2100);
  });
  it('un ciclo intermedio da menos demora que uno demasiado corto o demasiado largo', () => {
    const d = (c: number) => getMetrics(run(1, c)).meanDelay;
    expect(d(60)).toBeLessThan(d(16));
    expect(d(60)).toBeLessThan(d(120) + 8);
    expect(d(80)).toBeLessThan(d(24));
  });
  it('umbrales de estrellas del nivel 1 coherentes (promedio de semillas fijas)', () => {
    const [s3, s2, s1] = level.stars.hobbie!;
    expect(s3).toBeLessThan(s2);
    expect(s2).toBeLessThan(s1);
    expect(evaluate(level, { cycle: 80 }).meanDelay).toBeLessThanOrEqual(s3);
    expect(evaluate(level, { cycle: 16 }).meanDelay).toBeGreaterThan(s1);
  });
});

describe('valor dorado (cambió a propósito el 2026-11-27: tiempo de reacción 1 s, frenado ITE 3,05 m/s², amarillo 3,5 s; no debe cambiar al refactorizar)', () => {
  it('nivel 1, semilla 1, ciclo 60', () => {
    const w = createWorld(level, 1, { cycle: 60 });
    runFor(w, level.duration);
    expect(getMetrics(w).meanDelay).toBe(21.71088167453377);
  });
});
