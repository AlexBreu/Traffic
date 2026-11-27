import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { websterFor, WEBSTER, SCENARIOS } from '../src/sim';

describe('Webster', () => {
  it('nivel 1: Y, L y C₀ siguen la fórmula con los supuestos declarados', () => {
    const w = websterFor(LEVELS[0], { cycle: 60 });
    const y = 550 / WEBSTER.saturation; // un carril por rama, de frente
    expect(w.phases).toHaveLength(2);
    expect(w.Y).toBeCloseTo(2 * y, 9);
    expect(w.L).toBeCloseTo(2 * (3.5 + 1 + WEBSTER.startupLost - WEBSTER.yellowExtension), 9);
    expect(w.C0).toBeCloseTo((1.5 * w.L + 5) / (1 - w.Y), 9);
  });
  it('los verdes de Webster suman C₀ − L y son proporcionales a y', () => {
    const w = websterFor(LEVELS[1], { cycle: 60 });
    expect(w.phases[0].gWebster + w.phases[1].gWebster).toBeCloseTo(w.C0 - w.L, 9);
    expect(w.phases[0].gWebster / w.phases[1].gWebster).toBeCloseTo(w.phases[0].y / w.phases[1].y, 9);
  });
  it('un cruce sin capacidad (Y ≥ 1) da C₀ infinito', () => {
    const heavy = { ...LEVELS[0], demand: { N: 1200, E: 1200, S: 1200, W: 1200 } };
    expect(websterFor(heavy, {}).C0).toBe(Infinity);
  });
  it('los escenarios de cada dificultad parten del día normal', () => {
    expect(SCENARIOS.hobbie).toEqual([1]);
    expect(SCENARIOS.entusiasta[0]).toBe(1);
    expect(SCENARIOS.profesional[1]).toBeGreaterThan(SCENARIOS.entusiasta[1]);
  });
});
