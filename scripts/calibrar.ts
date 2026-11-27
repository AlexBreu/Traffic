// Calibración: demora media por ciclo, para fijar los umbrales de estrellas.
import { createWorld, getMetrics, runFor } from '../src/sim';
import { LEVELS } from '../src/levels';

const level = LEVELS[0];
console.log('ciclo  demora  colaMax  paradas  atendidos/generados  LOS');
for (const cycle of [10, 16, 20, 24, 30, 36, 40, 46, 50, 60, 80, 100, 120]) {
  const ds: number[] = [];
  let last = getMetrics(createWorld(level, 1));
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = createWorld(level, seed, { cycle });
    runFor(w, level.duration);
    last = getMetrics(w);
    ds.push(last.meanDelay);
  }
  const mean = ds.reduce((a, b) => a + b, 0) / ds.length;
  console.log(
    String(cycle).padStart(5), mean.toFixed(1).padStart(7), String(last.maxQueue).padStart(8),
    String(last.stops).padStart(8), `${last.crossed}/${last.generated}`.padStart(14), ' ', last.los,
    ' [' + ds.map((d) => d.toFixed(1)).join(', ') + ']',
  );
}
