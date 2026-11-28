import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { evaluate, type Settings } from '../src/sim';

/**
 * Valores dorados de los niveles (promedio de 5 semillas): el plan por defecto y la solución.
 * Fijan el comportamiento de sim/ para que un refactor (vueltas, multicarril) no lo cambie sin que se note.
 * Si un cambio los mueve A PROPÓSITO, regenera la tabla y explica por qué en el commit.
 */
const GOLDEN: [number, string, Partial<Settings>, number, number][] = [
  [1, 'def', {}, 143.04842618799336, 0],
  [1, 'sol', {"cycle": 60}, 19.428122680966787, 0],
  [2, 'def', {}, 41.5865985728516, 0],
  [2, 'sol', {"split": 70}, 16.679999511653204, 0],
  [3, 'def', {}, 20.088137783955247, 52],
  [3, 'sol', {"yellow": 3.5}, 22.57612665988558, 0],
  [4, 'def', {}, 39.367483758293005, 0],
  [4, 'sol', {"split1": 70, "split2": 30}, 17.706771838065823, 0],
  [5, 'def', {}, 20.158124985712462, 0],
  [5, 'sol', {"mode": 1}, 8.978596368136694, 0],
  [6, 'def', {}, 40.99858950753039, 0],
  [6, 'sol', {"maxGreen": 30}, 26.388183291003067, 0],
  [7, 'def', {}, 44.81710459402597, 0],
  [7, 'sol', {"leftNS": 1, "leftEW": 0}, 36.800509761315965, 0],
  [8, 'def', {}, 22.412702809285367, 0],
  [8, 'sol', {"split": 65}, 16.797845417287473, 0],
  [9, 'def', {}, 21.25053833009914, 2],
  [9, 'sol', {"pedMode": 1, "walk": 7}, 22.07563342178843, 0],
  [11, 'def', {}, 33.79604245104319, 0],
  [11, 'sol', {"tsp": 1}, 28.732374469897984, 0],
  [12, 'def', {}, 66.22455712224738, 1],
  [12, 'sol', {"preempt": 1}, 39.714283645935, 0],
  [13, 'def', {}, 36.52722759482052, 0],
  [13, 'sol', {"split2": 20}, 16.187537876174435, 0],
  [14, 'def', {}, 29.763049960160295, 0],
  [14, 'sol', {"form": 1}, 17.98438356575365, 0],
  [15, 'def', {}, 26.260497643888193, 0],
  [15, 'sol', {"offset2": 30, "offset3": 0}, 16.602881907827275, 0],
  [16, 'def', {}, 21.680744459068993, 2],
  [16, 'sol', {"pedButton": 1}, 19.81959249999253, 0],
];

describe('valores dorados de los niveles', () => {
  it.each(GOLDEN)('nivel %i, %s', (id, _k, settings, delay, conflicts) => {
    const e = evaluate(LEVELS.find((l) => l.id === id)!, settings);
    expect(e.meanDelay).toBe(delay);
    expect(e.conflicts).toBe(conflicts);
  });
});
