import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { createWorld, effectiveLevel, evaluate, geometryOf, getMetrics, pointAt, runFor, step, DEFAULT_SETTINGS } from '../src/sim';

const level = LEVELS.find((l) => l.id === 14)!;

describe('glorieta', () => {
  it('la forma alternativa sustituye a la base solo con form = 1', () => {
    expect(effectiveLevel(level, { form: 0 })).toBe(level);
    const ring = effectiveLevel(level, { form: 1 });
    expect(ring.ring).toBeDefined();
    expect(ring).toBe(effectiveLevel(level, { form: 1 })); // en caché
    expect(level.ring).toBeUndefined();
  });
  it('las trayectorias giran en sentido antihorario y salen por la rama correcta', () => {
    const g = geometryOf(effectiveLevel(level, { form: 1 }));
    const deg = (k: string) => Math.round((pointAt(g.paths[k], g.paths[k].length + 2).angle * 180) / Math.PI);
    expect(Math.abs(deg('N0R'))).toBe(180); // derecha desde N: sale hacia el oeste
    expect(deg('N0T')).toBe(90); // de frente desde N: sale hacia el sur
    expect(deg('N0L') + 0).toBeCloseTo(0, 5); // izquierda desde N: sale hacia el este
    // El recorrido de la izquierda (270°) es más largo que el de frente (180°) y el de la derecha (90°).
    expect(g.paths['N0L'].length).toBeGreaterThan(g.paths['N0T'].length);
    expect(g.paths['N0T'].length).toBeGreaterThan(g.paths['N0R'].length);
  });
  it('sin semáforos todos los grupos están en verde y los vehículos del anillo no se atraviesan', () => {
    const w = createWorld(level, 1, { form: 1 });
    expect(w.intersection.controller.kind).toBe('none');
    for (let i = 0; i < 6000; i++) {
      step(w);
      expect(Object.values(w.intersection.signals).every((s) => s === 'green')).toBe(true);
      const inside = [];
      for (const id of w.geo.laneIds) for (const v of w.lanes[id]) if (v.x > 0) inside.push(v);
      for (let a = 0; a < inside.length; a++)
        for (let b = a + 1; b < inside.length; b++) {
          const pa = pointAt(w.geo.paths[inside[a].lane + inside[a].move], inside[a].x - inside[a].len / 2);
          const pb = pointAt(w.geo.paths[inside[b].lane + inside[b].move], inside[b].x - inside[b].len / 2);
          if (inside[a].lane !== inside[b].lane) expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeGreaterThan(1.0);
        }
    }
  });
  it('los vehículos entran, circulan y salen; con poco tráfico casi nadie espera', () => {
    const light = { ...level, demand: { N: 150, E: 150, S: 150, W: 150 } };
    const w = createWorld(light, 2, { form: 1 });
    runFor(w, 600);
    const m = getMetrics(w);
    expect(w.stats.exited).toBeGreaterThan(0.8 * w.stats.generated);
    expect(m.meanDelay).toBeLessThan(8);
    expect(w.stats.conflicts).toBe(0);
  });
  it('con más flujo la demora de la glorieta sube mucho (se satura)', () => {
    const at = (d: number) => evaluate({ ...level, demand: { N: d, E: d, S: d, W: d } }, { form: 1 }).meanDelay;
    expect(at(700)).toBeGreaterThan(3 * at(300));
  });
  it('es determinista y los ajustes del semáforo no cambian la glorieta', () => {
    const a = createWorld(level, 3, { form: 1, cycle: 40 });
    const b = createWorld(level, 3, { form: 1, cycle: 120 });
    runFor(a, 300);
    runFor(b, 300);
    expect(getMetrics(a)).toEqual(getMetrics(b));
    expect(DEFAULT_SETTINGS.form).toBe(0);
  });
});
