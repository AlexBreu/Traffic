// Barrido de un nivel: recorre la rejilla de sus controles y muestra demora y conflictos.
// Uso: npm run barrido -- <nivel> [dificultad]
import { evaluate, type Difficulty } from '../src/sim';
import { CONTROLS, LEVELS } from '../src/levels';

const id = Number(process.argv[2] ?? 1);
const diff = (process.argv[3] ?? 'hobbie') as Difficulty;
const level = LEVELS.find((l) => l.id === id)!;
const ids = level.controls[diff] ?? [];
const grids = ids.map((c) => CONTROLS[c].grid);

function* product(i = 0, acc: number[] = []): Generator<number[]> {
  if (i === grids.length) return yield acc;
  for (const v of grids[i]) yield* product(i + 1, [...acc, v]);
}

const rows: { vals: number[]; d: number; c: number; served: number }[] = [];
for (const vals of product()) {
  const settings = Object.fromEntries(ids.map((c, i) => [c, vals[i]]));
  const e = evaluate(level, settings);
  rows.push({ vals, d: e.meanDelay, c: e.conflicts, served: e.served });
}
console.log(`Nivel ${id} (${diff}) controles: ${ids.join(', ')}  semillas ${level.seeds}`);
for (const r of rows) {
  console.log(r.vals.map((v) => String(v).padStart(5)).join(' '), ' demora', r.d.toFixed(1).padStart(7), ' conflictos', String(r.c).padStart(3), ' atendidos', (r.served * 100).toFixed(0) + '%');
}
const safe = rows.filter((r) => r.c === 0);
const best = safe.reduce((a, b) => (b.d < a.d ? b : a), safe[0]);
console.log('MEJOR sin conflictos:', best && best.vals.join(' / '), best && best.d.toFixed(1));
