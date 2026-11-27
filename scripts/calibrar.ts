// Calibración por búsqueda: encuentra el mejor plan de cada dificultad y fija los umbrales de estrellas.
// Uso: npm run calibrar -- <nivel> [nivel...]      (escribe en src/levels/levelNN.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_SETTINGS, evaluate, starsFor, type Difficulty, type LevelJson, type Settings } from '../src/sim';
import { CONTROLS, LEVELS } from '../src/levels';

/** Multiplicadores de los umbrales (3★, 2★, 1★) sobre el mejor plan hallado; Hobbie conserva los suyos. */
const MULT: Record<Difficulty, number[]> = {
  hobbie: [1.3, 1.7, 2.5],
  entusiasta: [1.12, 1.35, 1.8],
  profesional: [1.05, 1.2, 1.5],
};
const HOBBIE_SOLUTION: Record<number, Partial<Settings>> = {
  1: { cycle: 60 }, 2: { split: 70 }, 3: { yellow: 3.5 }, 4: { split1: 70, split2: 30 },
  5: { mode: 1 }, 6: { maxGreen: 30 }, 7: { leftNS: 1, leftEW: 0 }, 8: { split: 65 },
};

const cost = (e: { meanDelay: number; conflicts: number; overBudget: boolean }) =>
  e.overBudget ? 1e7 : e.conflicts > 0 ? 1e6 + e.conflicts : e.meanDelay;

function search(level: LevelJson, tier: Difficulty, start: Partial<Settings>) {
  const ids = level.controls[tier] ?? [];
  // Todos los valores definidos: un control sin valor inicial anularía el valor base del simulador.
  const cur: Record<string, number> = { ...DEFAULT_SETTINGS, ...start } as unknown as Record<string, number>;
  const ev = (s: Record<string, number>) => evaluate(level, s as Partial<Settings>, level.seeds, tier);
  let best = ev(cur);
  for (let pass = 0; pass < 3; pass++) {
    let improved = false;
    for (const id of ids) {
      for (const v of CONTROLS[id].grid) {
        if (cur[id] === v) continue;
        const e = ev({ ...cur, [id]: v });
        if (cost(e) < cost(best) - 1e-9) {
          best = e;
          cur[id] = v;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return { settings: cur, e: best };
}

for (const arg of process.argv.slice(2)) {
  const id = Number(arg);
  const file = `src/levels/level${String(id).padStart(2, '0')}.json`;
  const json = JSON.parse(readFileSync(file, 'utf8')) as LevelJson;
  const level = LEVELS.find((l) => l.id === id)!;
  json.optimum = {};
  for (const tier of ['hobbie', 'entusiasta', 'profesional'] as Difficulty[]) {
    // Dos arranques: el plan por defecto del nivel y la solución de Hobbie.
    const starts: Partial<Settings>[] = [{ ...level.defaults }, { ...level.defaults, ...HOBBIE_SOLUTION[id] }];
    const runs = starts.map((s) => search(level, tier, s));
    const win = runs.reduce((a, b) => (cost(b.e) < cost(a.e) ? b : a));
    const picked = Object.fromEntries((level.controls[tier] ?? []).map((c) => [c, win.settings[c]])) as Partial<Settings>;
    // Lo que no controla el jugador en esa dificultad queda en el valor por defecto del nivel.
    const full = { ...level.defaults, ...picked };
    const optimum = evaluate(level, full, level.seeds, tier);
    json.optimum[tier] = { settings: picked, delay: optimum.meanDelay };
    // Hobbie conserva sus umbrales hechos a mano; un nivel nuevo (umbrales en 0) los toma de la búsqueda.
    if (tier !== 'hobbie' || json.stars.hobbie?.[0] === 0) {
      const best = optimum.meanDelay;
      const base = evaluate(level, {}, level.seeds, tier);
      let th = MULT[tier].map((m) => Math.round(best * m * 10) / 10);
      // El plan por defecto no debe aprobar: la 1★ queda por debajo de su demora.
      if (th[2] >= base.meanDelay) {
        const k = (base.meanDelay * 0.97) / th[2];
        th = th.map((t) => Math.round(t * k * 10) / 10);
      }
      json.stars[tier] = th;
      const st = starsFor(th, optimum.meanDelay, optimum.conflicts, optimum.overBudget);
      console.log(`L${id} ${tier}: mejor ${best.toFixed(1)} (${JSON.stringify(picked)}) riesgo ${optimum.conflicts} umbrales ${th} -> ${st}★; defecto ${base.meanDelay.toFixed(1)} riesgo ${base.conflicts}`);
    } else {
      console.log(`L${id} hobbie: mejor ${optimum.meanDelay.toFixed(1)} ${JSON.stringify(picked)} (umbrales vigentes ${json.stars.hobbie})`);
    }
  }
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
}
