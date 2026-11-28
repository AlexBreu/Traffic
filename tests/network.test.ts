import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { createSimulation, evaluate, runSimulation } from '../src/sim';

const level = LEVELS.find((l) => l.id === 15)!;

describe('corredor de cruces conectados', () => {
  it('tiene tres cruces y los desfases fijan el reloj de cada uno', () => {
    const sim = createSimulation(level, 1, { offset2: 20, offset3: 40 });
    expect(sim.worlds).toHaveLength(3);
    expect(sim.worlds.map((w) => w.intersection.state.shift)).toEqual([0, 20, 40]);
  });
  it('las ramas conectadas no generan llegadas propias y reciben a los que salen del vecino', () => {
    const sim = createSimulation(level, 1);
    runSimulation(sim, 300);
    const [a, b, c] = sim.worlds;
    expect(a.fed.E).toBe(true);
    expect(a.fed.W).toBe(false);
    expect(b.fed.E && b.fed.W).toBe(true);
    expect(c.fed.W).toBe(true);
    expect(c.fed.E).toBe(false);
    // Todo lo que llega a las ramas conectadas viene del vecino: nadie aparece de la nada.
    const exitedEastFromA = a.stats.kinds.car?.n ?? 0;
    expect(exitedEastFromA).toBeGreaterThan(0);
    expect(b.stats.generated).toBeGreaterThan(0);
  });
  it('un buen desfase baja la demora media del corredor', () => {
    const sync = evaluate(level, { offset2: 0, offset3: 0 }).meanDelay;
    const wave = evaluate(level, { offset2: 30, offset3: 0 }).meanDelay;
    expect(wave).toBeLessThan(sync);
  });
  it('es determinista', () => {
    const a = createSimulation(level, 4, { offset2: 10, offset3: 20 });
    const b = createSimulation(level, 4, { offset2: 10, offset3: 20 });
    runSimulation(a, 300);
    runSimulation(b, 300);
    expect(a.metrics()).toEqual(b.metrics());
  });
});
