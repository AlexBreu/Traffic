// Calibración de los niveles de línea (capítulo «Transporte público»).
// Recorre TODAS las combinaciones de la rejilla de controles de cada dificultad (son pocas), guarda el
// mejor plan y fija los umbrales de estrellas. Además imprime lo que hace falta para decidir si el nivel
// tiene una decisión real: el barrido completo, el ganador de cada escenario y la diferencia pareada
// (misma semilla) entre el mejor plan y sus rivales, con su dispersión.
// Uso: npm run calibrar-linea -- <nivel> [nivel...] [--ver]     (--ver no escribe el JSON)
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateLine, linePlanOf, SCENARIOS, type Difficulty, type LineEvaluation, type LineLevelJson, type LinePlan } from '../src/sim';
import { CONTROLS, LINE_LEVELS } from '../src/levels';

/** Umbrales (3★, 2★, 1★) como múltiplos del mejor plan hallado. Se eligieron tras los barridos exploratorios (ver SPEC): no cambian qué plan gana. Un nivel puede traer los suyos (`starMult`). */
export const LINE_MULT: Record<Difficulty, number[]> = {
  hobbie: [1.04, 1.15, 1.3],
  entusiasta: [1.04, 1.12, 1.25],
  profesional: [1.03, 1.1, 1.2],
};
const r1 = (x: number) => Math.round(x * 10) / 10;
const fails = (e: LineEvaluation) => e.overBudget || e.unresolved > 0;
const cost = (e: LineEvaluation) => (e.overBudget ? 1e7 : e.unresolved > 0 ? 1e6 + e.unresolved : e.score);
const args = process.argv.slice(2);
const dry = args.includes('--ver');

for (const arg of args.filter((a) => !a.startsWith('--'))) {
  const id = Number(arg);
  const file = `src/levels/level${id}.json`;
  const json = JSON.parse(readFileSync(file, 'utf8')) as LineLevelJson;
  const level = LINE_LEVELS.find((l) => l.id === id)!;
  json.optimum = {};
  for (const tier of ['hobbie', 'entusiasta', 'profesional'] as Difficulty[]) {
    const ids = level.controls[tier] ?? [];
    const grids = ids.map((c) => CONTROLS[c].grid);
    const combos: number[][] = grids.reduce<number[][]>((acc, g) => acc.flatMap((a) => g.map((v) => [...a, v])), [[]]);
    const rows = combos.map((vals) => {
      const plan = Object.fromEntries(ids.map((c, i) => [c, vals[i]])) as Partial<LinePlan>;
      return { plan, e: evaluateLine(level, plan, level.seeds, tier) };
    });
    rows.sort((a, b) => cost(a.e) - cost(b.e));
    const best = rows[0];
    const base = evaluateLine(level, {}, level.seeds, tier);
    console.log(`\n== L${id} ${tier} (${ids.join(', ')}; ${combos.length} planes; escenarios ${SCENARIOS[tier].join(' y ')}) ==`);
    const nSeeds = level.seeds.length;
    const paired = (e: LineEvaluation) => {
      // Diferencia pareada con el mejor plan, corrida por corrida (mismo escenario y semilla).
      const d = e.runs.map((m, i) => m.score - best.e.runs[i].score);
      const mean = d.reduce((a, b) => a + b, 0) / d.length;
      const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length);
      return `Δ ${mean.toFixed(1)} ± ${sd.toFixed(1)} (peor en ${d.filter((x) => x > 0).length}/${d.length})`;
    };
    for (const r of rows.slice(0, 12)) {
      const tag = fails(r.e) ? (r.e.overBudget ? ' [excede presupuesto]' : ' [sin resolver]') : '';
      console.log(`  ${JSON.stringify(r.plan)} ${r.e.score.toFixed(1)}  [${r.e.byScenario.map((s) => s.score.toFixed(0)).join(' | ')}]  espera ${r.e.meanWait.toFixed(0)} p95 ${r.e.p95Wait.toFixed(0)} CV ${r.e.headwayCv.toFixed(2)}  ${r === best ? '' : paired(r.e)}${tag}`);
    }
    // Ganador de cada escenario por separado: si no coincide con el del promedio, la decisión depende de la demanda.
    SCENARIOS[tier].forEach((scale, k) => {
      const ok = rows.filter((r) => !fails(r.e));
      const w = ok.reduce((a, b) => (b.e.byScenario[k].score < a.e.byScenario[k].score ? b : a));
      console.log(`  ganador con demanda ×${scale}: ${JSON.stringify(w.plan)} ${w.e.byScenario[k].score.toFixed(1)} (semillas del mejor: ${best.e.runs.slice(k * nSeeds, (k + 1) * nSeeds).map((m) => m.score.toFixed(0)).join(', ')})`);
    });
    // Borde: ¿el mejor valor de algún control de rango cae en un extremo de su rejilla?
    ids.forEach((c) => {
      const g = CONTROLS[c].grid;
      const v = (linePlanOf(level, best.plan) as unknown as Record<string, number>)[c];
      if (CONTROLS[c].kind === 'range' && (v === g[0] || v === g[g.length - 1])) console.log(`  AVISO: el óptimo de «${c}» (${v}) está en el borde de su rango`);
    });
    json.optimum[tier] = { settings: best.plan, delay: best.e.score };
    let [t0, t1, t2] = (level.starMult ?? LINE_MULT[tier]).map((m) => r1(best.e.score * m));
    // El plan por defecto no debe aprobar: si es válido y cabría bajo la 1★, los umbrales se reparten entre el óptimo y él.
    if (!fails(base) && t2 >= base.score) {
      const gap = base.score - best.e.score;
      t0 = r1(Math.min(t0, best.e.score + 0.2 * gap));
      t1 = r1(Math.max(t0 + 0.1, Math.min(t1, best.e.score + 0.45 * gap)));
      t2 = r1(Math.max(t1 + 0.1, best.e.score + 0.75 * gap));
    }
    json.stars[tier] = [t0, t1, t2];
    const starsOf = (e: LineEvaluation) => (fails(e) ? 0 : e.score <= t0 ? 3 : e.score <= t1 ? 2 : e.score <= t2 ? 1 : 0);
    const count = [0, 1, 2, 3].map((n) => rows.filter((r) => starsOf(r.e) === n).length);
    console.log(`  umbrales ${t0}, ${t1}, ${t2}; por defecto ${base.score.toFixed(1)}${fails(base) ? ' (sin resolver)' : ''} -> ${starsOf(base)}★; planes con 3★/2★/1★/0★: ${count[3]}/${count[2]}/${count[1]}/${count[0]}`);
  }
  if (!dry) writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
}
