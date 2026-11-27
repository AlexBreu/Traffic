import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import {
  createWorld, evaluate, exitLeg, geometryOf, getMetrics, pointAt, runFor, step,
  type LevelJson, type Move,
} from '../src/sim';

const level7 = LEVELS.find((l) => l.id === 7)!;
const legacy = LEVELS[0];

describe('geometría de las vueltas', () => {
  it('la rama de salida de cada movimiento', () => {
    expect(exitLeg('N', 'T')).toBe('S');
    expect(exitLeg('N', 'L')).toBe('E'); // viniendo del norte (rumbo sur), izquierda = este
    expect(exitLeg('N', 'R')).toBe('W');
    expect(exitLeg('E', 'L')).toBe('S');
    expect(exitLeg('S', 'L')).toBe('W');
    expect(exitLeg('W', 'R')).toBe('S');
  });
  it('las curvas giran hacia el lado correcto (rumbo de salida)', () => {
    const g = geometryOf(level7);
    const deg = (k: string) => Math.round((pointAt(g.paths[k], g.paths[k].length + 2).angle * 180) / Math.PI);
    expect(deg('N0L') + 0).toBeCloseTo(0, 5); // N izquierda → rumbo este
    expect(Math.abs(deg('N2R'))).toBe(180); // N derecha → rumbo oeste
    expect(deg('E0L')).toBe(90); // E izquierda → rumbo sur
    expect(deg('N1T')).toBe(90); // de frente sigue al sur
  });
  it('en los niveles viejos la caja de frente mide exactamente 12 m', () => {
    const g = geometryOf(legacy);
    expect(g.paths['N0T'].length).toBe(12);
  });
  it('conflictos: izquierda contra el frente opuesto sí; opuestos de frente y izquierda-izquierda no', () => {
    const g = geometryOf(level7);
    expect(g.conflicts['N0L']['S1T']).toBeDefined();
    expect(g.conflicts['N1T']['S1T']).toBeUndefined();
    expect(g.conflicts['N0L']['S0L']).toBeUndefined();
    expect(g.conflicts['N1T']['E1T']).toBeDefined(); // cruce de ejes
  });
  it('con carriles de salida distintos, la izquierda y la derecha opuestas no se encuentran', () => {
    const g = geometryOf(level7);
    expect(g.conflicts['N0L']['S2R']).toBeUndefined();
  });
});

describe('vueltas en la simulación', () => {
  it('cada vehículo usa un carril que admite su movimiento y las proporciones se cumplen', () => {
    const w = createWorld(level7, 3);
    const seen: Record<Move, number> = { L: 0, T: 0, R: 0 };
    const ids = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      step(w);
      for (const id of w.geo.laneIds)
        for (const v of w.lanes[id]) {
          if (ids.has(v.id)) continue;
          ids.add(v.id);
          expect(w.geo.laneMoves[id]).toContain(v.move);
          if (v.approach === 'N' || v.approach === 'S') seen[v.move]++;
        }
    }
    const total = seen.L + seen.T + seen.R;
    expect(seen.L / total).toBeGreaterThan(0.2);
    expect(seen.L / total).toBeLessThan(0.4);
  });
  it('elegir vueltas no altera las llegadas: mismos vehículos generados con y sin vueltas', () => {
    const noTurns: LevelJson = { ...level7, turns: undefined };
    const a = createWorld(level7, 5);
    const b = createWorld(noTurns, 5);
    runFor(a, 300);
    runFor(b, 300);
    expect(a.stats.generated).toBe(b.stats.generated);
  });
  it('las vueltas terminan su recorrido (salen del mapa)', () => {
    const w = createWorld(level7, 2, { leftNS: 1, leftEW: 1 });
    runFor(w, 400);
    expect(w.stats.exited).toBeGreaterThan(0.6 * w.stats.crossed);
  });
  it('M5: con flechas protegidas en los dos ejes no hay eventos de riesgo; con amarillo y todo-rojo mínimos sí', () => {
    expect(evaluate(level7, { leftNS: 1, leftEW: 1 }).conflicts).toBe(0);
    expect(evaluate(level7, { leftNS: 1, leftEW: 1, yellow: 1, allRed: 0 }).conflicts).toBeGreaterThan(0);
  });
  it('M5: una izquierda permitida cede el paso: nunca coincide en movimiento con el frente opuesto en una corrida ligera', () => {
    const light: LevelJson = { ...level7, demand: { N: 250, S: 250, E: 150, W: 150 } };
    expect(evaluate(light, { leftNS: 0, leftEW: 0 }).conflicts).toBe(0);
  });
  it('la elección depende del régimen de demanda: con poco tráfico gana permitido; con mucho, proteger N–S', () => {
    const light: LevelJson = { ...level7, demand: { N: 250, S: 250, E: 150, W: 150 } };
    expect(evaluate(light, { leftNS: 0, leftEW: 0 }).meanDelay).toBeLessThan(evaluate(light, { leftNS: 1, leftEW: 1 }).meanDelay);
    expect(evaluate(level7, { leftNS: 1, leftEW: 0 }).meanDelay).toBeLessThan(evaluate(level7, { leftNS: 0, leftEW: 0 }).meanDelay);
    expect(evaluate(level7, { leftNS: 1, leftEW: 0 }).meanDelay).toBeLessThan(evaluate(level7, { leftNS: 1, leftEW: 1 }).meanDelay);
  }, 60000);
  it('determinismo con vueltas', () => {
    const a = createWorld(level7, 9, { leftNS: 1 });
    const b = createWorld(level7, 9, { leftNS: 1 });
    runFor(a, 300);
    runFor(b, 300);
    expect(getMetrics(a)).toEqual(getMetrics(b));
  });
});
