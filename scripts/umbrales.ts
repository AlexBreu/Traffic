// Recalcula los umbrales de Entusiasta y Profesional a partir del óptimo ya guardado (sin buscar de nuevo).
// Uso: npm run umbrales -- <nivel> [nivel...]
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluate, starsFor, type LevelJson } from '../src/sim';
import { LEVELS } from '../src/levels';

const MULT: Record<'hobbie' | 'entusiasta' | 'profesional', number[]> = {
  hobbie: [1.3, 1.7, 2.5],
  entusiasta: [1.12, 1.35, 1.8],
  profesional: [1.05, 1.2, 1.5],
};
const r1 = (x: number) => Math.round(x * 10) / 10;

for (const arg of process.argv.slice(2)) {
  const id = Number(arg);
  const file = `src/levels/level${String(id).padStart(2, '0')}.json`;
  const json = JSON.parse(readFileSync(file, 'utf8')) as LevelJson;
  const level = LEVELS.find((l) => l.id === id)!;
  for (const tier of ['hobbie', 'entusiasta', 'profesional'] as const) {
    // Hobbie solo se recalcula si es un nivel nuevo (umbrales en 0).
    if (tier === 'hobbie' && json.stars.hobbie?.[0] !== 0) continue;
    const opt = json.optimum?.[tier];
    if (!opt) continue;
    const base = evaluate(level, {}, level.seeds, tier);
    let [t0, t1, t2] = MULT[tier].map((m) => r1(opt.delay * m));
    // El plan por defecto no debe aprobar. Si es seguro, la 1★ queda por debajo de su demora (solo se
    // acota la 1★: las demás no se tocan para que el óptimo conserve sus 3★). Si es inseguro, ya da 0★.
    if (base.conflicts === 0 && !base.overBudget && t2 >= base.meanDelay) {
      t2 = r1(base.meanDelay * 0.97);
      if (t1 >= t2) t1 = r1((t0 + t2) / 2);
    }
    json.stars[tier] = [t0, t1, t2];
    const st = starsFor([t0, t1, t2], opt.delay, 0);
    const sd = starsFor([t0, t1, t2], base.meanDelay, base.conflicts, base.overBudget);
    console.log(`L${id} ${tier}: óptimo ${r1(opt.delay)} -> ${st}★; defecto ${r1(base.meanDelay)} riesgo ${base.conflicts} -> ${sd}★; umbrales ${t0}, ${t1}, ${t2}`);
  }
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
}
