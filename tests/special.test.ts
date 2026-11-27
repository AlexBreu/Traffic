import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { createWorld, evaluate, getMetrics, runFor, step } from '../src/sim';

const tsp = LEVELS.find((l) => l.id === 11)!;
const amb = LEVELS.find((l) => l.id === 12)!;

describe('vehículos especiales y prioridad', () => {
  it('los autobuses paran en su parada el tiempo de ascenso y descenso', () => {
    const w = createWorld(tsp, 2, { tsp: 0 });
    let dwelled = 0;
    for (let i = 0; i < 9000; i++) {
      step(w);
      for (const id of w.geo.laneIds)
        for (const v of w.lanes[id]) if (v.kind === 'bus' && v.v < 0.3 && Math.abs(v.x + tsp.busStop!.x) < 4) dwelled++;
    }
    expect(dwelled * 0.1).toBeGreaterThan(tsp.busStop!.dwell); // al menos una parada completa
  });
  it('la prioridad al autobús baja su demora y mejora el puntaje por persona', () => {
    const off = getMetrics(runWorld(tsp, { tsp: 0 }));
    const on = getMetrics(runWorld(tsp, { tsp: 1 }));
    expect(on.busDelay).toBeLessThan(off.busDelay);
    expect(evaluate(tsp, { tsp: 1 }).meanDelay).toBeLessThan(evaluate(tsp, { tsp: 0 }).meanDelay);
  });
  it('topes demasiado altos de prioridad empeoran al resto del tráfico', () => {
    const mild = evaluate(tsp, { tsp: 1, tspExt: 10, tspCut: 12 });
    const extreme = evaluate(tsp, { tsp: 1, tspExt: 20, tspCut: 24 });
    expect(extreme.meanDelay).toBeGreaterThan(mild.meanDelay);
  });
  it('la preemption baja la demora de la ambulancia', () => {
    const off = getMetrics(runWorld(amb, { preempt: 0 }));
    const on = getMetrics(runWorld(amb, { preempt: 1 }));
    expect(on.ambDelay).toBeLessThan(off.ambDelay);
    expect(evaluate(amb, { preempt: 1 }).meanDelay).toBeLessThan(evaluate(amb, { preempt: 0 }).meanDelay);
  });
  it('con prioridad nunca hay dos ejes en verde a la vez (se respetan amarillo y todo-rojo)', () => {
    for (const [level, s] of [[tsp, { tsp: 1, tspExt: 20, tspCut: 24 }], [amb, { preempt: 1 }]] as const) {
      const w = createWorld(level, 3, s);
      for (let i = 0; i < 9000; i++) {
        step(w);
        const g = w.intersection.signals;
        expect(g.N === 'green' && g.E === 'green').toBe(false);
        expect(g.S === 'green' && g.W === 'green').toBe(false);
      }
    }
  });
  it('las ambulancias llegan en los instantes indicados', () => {
    const w = createWorld(amb, 1, { preempt: 1 });
    runFor(w, 900);
    expect(w.stats.kinds.amb?.n ?? 0).toBeGreaterThanOrEqual(6);
  });
  it('el reloj del controlador no se desplaza si la prioridad está apagada', () => {
    const w = createWorld(amb, 1, { preempt: 0 });
    runFor(w, 400);
    expect(w.intersection.state.shift).toBe(0);
  });
});

function runWorld(level: (typeof LEVELS)[number], s: Record<string, number>) {
  const w = createWorld(level, 1, s);
  runFor(w, level.duration);
  return w;
}
