import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { createWorld, evaluate, getMetrics, pedCrossTime, phasesOf, runFor, DEFAULT_SETTINGS } from '../src/sim';

const level = LEVELS.find((l) => l.id === 9)!;

describe('peatones', () => {
  it('el tiempo de cruce es ancho de calzada ÷ 1,2 m/s', () => {
    const w = createWorld(level, 1);
    expect(pedCrossTime(w, 'N')).toBeCloseTo(8 / 1.2, 9);
  });
  it('con fase exclusiva el ciclo tiene una fase peatonal más, con todos los vehículos en rojo', () => {
    const s = { ...DEFAULT_SETTINGS, ...level.defaults, pedMode: 1 };
    const phases = phasesOf(level, s);
    expect(phases[phases.length - 1].kind).toBe('ped');
    expect(phasesOf(level, { ...s, pedMode: 0 }).some((p) => p.kind === 'ped')).toBe(false);
    const w = createWorld(level, 1, { pedMode: 1 });
    for (let i = 0; i < 6000; i++) {
      runFor(w, 0.1);
      if (w.intersection.signals.PN === 'green') {
        for (const leg of ['N', 'E', 'S', 'W']) expect(w.intersection.signals[leg]).toBe('red');
      }
    }
  });
  it('los peatones llegan, esperan y cruzan; la demora peatonal es positiva y acotada por el ciclo', () => {
    const w = createWorld(level, 2, { pedMode: 0, cycle: 60 });
    runFor(w, 900);
    const m = getMetrics(w);
    expect(w.stats.pedCrossed).toBeGreaterThan(600); // 4 pasos × 700 personas/h × 0,25 h = 700
    expect(w.stats.pedCrossed).toBeLessThan(800);
    expect(m.pedDelay).toBeGreaterThan(5);
    expect(m.pedDelay).toBeLessThan(60);
  });
  it('un ciclo muy largo hace que algunos peatones crucen con el semáforo en contra (y se penalice)', () => {
    const short = createWorld(level, 3, { pedMode: 1, cycle: 40 });
    const long = createWorld(level, 3, { pedMode: 1, cycle: 140 });
    runFor(short, 900);
    runFor(long, 900);
    expect(long.stats.pedRisk).toBeGreaterThan(short.stats.pedRisk);
  });
  it('los vehículos que giran ceden el paso: con peatones cruzando, se detienen antes del paso', () => {
    const w = createWorld(level, 1, { pedMode: 0 });
    let stopped = 0;
    for (let i = 0; i < 9000; i++) {
      runFor(w, 0.1);
      for (const id of w.geo.laneIds)
        for (const v of w.lanes[id]) {
          if (v.crossed && v.v < 0.2 && v.x > 0 && w.peds[w.geo.paths[v.lane + v.move].exit].crossing.length > 0) stopped++;
        }
    }
    expect(stopped).toBeGreaterThan(0);
  });
  it('es determinista', () => {
    const a = createWorld(level, 4, { pedMode: 0 });
    const b = createWorld(level, 4, { pedMode: 0 });
    runFor(a, 300);
    runFor(b, 300);
    expect(getMetrics(a)).toEqual(getMetrics(b));
    expect(a.stats.pedCrossed).toBe(b.stats.pedCrossed);
  });
  it('sin peatones el puntaje es la demora de los vehículos', () => {
    const w = createWorld(LEVELS[0], 1);
    runFor(w, 120);
    const m = getMetrics(w);
    expect(m.score).toBe(m.meanDelay);
  });
});

describe('cruce escolar: botón peatonal', () => {
  const school = LEVELS.find((l) => l.id === 16)!;
  it('la demanda peatonal se concentra en las ventanas de entrada y salida', () => {
    const w = createWorld(school, 1, {});
    let inWindow = 0;
    let outside = 0;
    for (let i = 0; i < 9000; i++) {
      const before = w.stats.pedCrossed + w.peds.N.waiting.length + w.peds.E.waiting.length + w.peds.S.waiting.length + w.peds.W.waiting.length;
      runFor(w, 0.1);
      const after = w.stats.pedCrossed + w.peds.N.waiting.length + w.peds.E.waiting.length + w.peds.S.waiting.length + w.peds.W.waiting.length;
      const t = w.time;
      if ((t > 200 && t < 320) || (t > 620 && t < 740)) inWindow += Math.max(0, after - before);
      else outside += Math.max(0, after - before);
    }
    // Las ventanas duran 240 s de 900 y concentran la mayor parte de la gente.
    expect(inWindow).toBeGreaterThan(2 * outside);
  });
  it('con botón la fase peatonal se salta cuando nadie espera: más verde para los vehículos', () => {
    const a = evaluate(school, { pedButton: 0 }, school.seeds, 'hobbie');
    const b = evaluate(school, { pedButton: 1 }, school.seeds, 'hobbie');
    expect(b.meanDelay).toBeLessThan(a.meanDelay);
  });
});
