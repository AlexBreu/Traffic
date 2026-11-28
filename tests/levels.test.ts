import { describe, expect, it } from 'vitest';
import { CONTROLS, LEVELS, LEVEL_CHAPTER } from '../src/levels';
import { createWorld, evaluate, getMetrics, runFor, starsFor, DEFAULT_SETTINGS, type Settings } from '../src/sim';
import { check, pickExplain } from '../src/ui/explain';
import es from '../src/i18n/es.json';

/** Un plan que debe dar 3 estrellas en cada nivel (calibrado con `npm run barrido`). */
const SOLUTION: Record<number, Partial<Settings>> = {
  1: { cycle: 60 },
  2: { split: 70 },
  3: { yellow: 3.5 },
  4: { split1: 70, split2: 30 },
  5: { mode: 1 },
  6: { maxGreen: 30 },
  7: { leftNS: 1, leftEW: 0 },
  8: { split: 65 },
  9: { pedMode: 1, walk: 7 },
  11: { tsp: 1 },
  12: { preempt: 1 },
  13: { split2: 20 },
  14: { form: 1 },
  15: { offset2: 30, offset3: 0 },
  16: { pedButton: 1 },
};

const stars = (id: number, s: Partial<Settings>) => {
  const level = LEVELS.find((l) => l.id === id)!;
  const e = evaluate(level, s);
  return starsFor(level.stars.hobbie!, e.meanDelay, e.conflicts);
};

describe.each(LEVELS.map((l) => [l.id, l] as const))('nivel %i', (id, level) => {
  it('los valores por defecto están dentro del rango de sus controles', () => {
    for (const c of level.controls.hobbie!) {
      const def = CONTROLS[c];
      const v = (level.defaults as Record<string, number>)[c] ?? (DEFAULT_SETTINGS as unknown as Record<string, number>)[c];
      if (def.kind === 'range') {
        expect(v).toBeGreaterThanOrEqual(def.min!);
        expect(v).toBeLessThanOrEqual(def.max!);
      } else expect(def.options).toContain(v);
    }
  });
  it('el plan por defecto NO aprueba (0 estrellas), la solución da 3', () => {
    expect(stars(id, {})).toBe(0);
    expect(stars(id, SOLUTION[id])).toBe(3);
  });
  it('umbrales de estrellas ordenados y todos los textos existen en es', () => {
    const [a, b, c] = level.stars.hobbie!;
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    const keys = [level.i18n + '.name', level.i18n + '.concept', level.i18n + '.intro', level.i18n + '.goal', ...level.explain.map((r) => r.key)];
    for (const k of keys) {
      expect((es as Record<string, string>)[k], k).toBeTruthy();
    }
    expect(level.explain[level.explain.length - 1].when).toBeUndefined();
  });
  it('la corrida es determinista', () => {
    const a = createWorld(level, level.seeds[0]);
    const b = createWorld(level, level.seeds[0]);
    runFor(a, 300);
    runFor(b, 300);
    expect(getMetrics(a)).toEqual(getMetrics(b));
  });
});

describe('campaña', () => {
  it('los ids son únicos, cada nivel tiene capítulo y los capítulos no retroceden', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    const ch = LEVELS.map((l) => LEVEL_CHAPTER[l.id]);
    for (const c of ch) expect(c).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < ch.length; i++) expect(ch[i]).toBeGreaterThanOrEqual(ch[i - 1]);
  });
  it('M4: el actuado no da más demora que el fijo con demanda asimétrica', () => {
    const l5 = LEVELS.find((l) => l.id === 5)!;
    expect(evaluate(l5, { mode: 1 }).meanDelay).toBeLessThanOrEqual(evaluate(l5, { mode: 0 }).meanDelay);
  });
  it('nivel 3: amarillo corto produce eventos de riesgo y uno suficiente no', () => {
    const l3 = LEVELS.find((l) => l.id === 3)!;
    expect(evaluate(l3, { yellow: 1.5 }).conflicts).toBeGreaterThan(0);
    expect(evaluate(l3, { yellow: 3.5 }).conflicts).toBe(0);
  });
  it('nivel 4: la demanda por periodos genera lo esperado en cada mitad', () => {
    const l4 = LEVELS.find((l) => l.id === 4)!;
    const w = createWorld(l4, 1);
    runFor(w, 450);
    // Cada periodo suma 2 × 800 + 2 × 250 = 2100 veh/h: en 450 s son ~262 vehículos.
    expect(w.stats.generated).toBeGreaterThan(200);
    expect(w.stats.generated).toBeLessThan(330);
    runFor(w, 450);
    expect(w.stats.generated).toBeGreaterThan(430);
    expect(w.stats.generated).toBeLessThan(620);
  });
  it('el actuado nunca da verde a dos fases a la vez ni se cuelga sin llamada contraria', () => {
    const l5 = LEVELS.find((l) => l.id === 5)!;
    const w = createWorld(l5, 1, { mode: 1 });
    for (let i = 0; i < 9000; i++) {
      runFor(w, 0.1);
      const s = w.intersection.signals;
      expect(s.N === 'green' && s.E === 'green').toBe(false);
    }
  });
});

describe('reglas de "¿Qué pasó?"', () => {
  it('evalúan condiciones simples y compuestas', () => {
    expect(check('a<5', { a: 3 })).toBe(true);
    expect(check('a<5 and b>=2', { a: 3, b: 1 })).toBe(false);
    expect(check(undefined, {})).toBe(true);
    expect(pickExplain([{ when: 'x==1', key: 'uno' }, { key: 'otro' }], { x: 2 })).toBe('otro');
  });
});

describe('i18n', () => {
  it('cada control tiene etiqueta y ayuda', () => {
    for (const [id, def] of Object.entries(CONTROLS)) {
      expect((es as Record<string, string>)[`control.${id}.label`], id).toBeTruthy();
      expect((es as Record<string, string>)[`control.${id}.help`], id).toBeTruthy();
      if (def.kind === 'choice') for (const o of def.options!) expect((es as Record<string, string>)[`control.${id}.opt${o}`]).toBeTruthy();
    }
  });
});

describe.each(LEVELS.map((l) => [l.id, l] as const))('nivel %i por dificultad', (_id, level) => {
  for (const tier of ['entusiasta', 'profesional'] as const) {
    it(`${tier}: controles válidos, umbrales ordenados, el plan por defecto no aprueba y el óptimo guardado da 3 estrellas`, () => {
      for (const c of level.controls[tier]!) expect(CONTROLS[c], c).toBeDefined();
      const [a, b, c] = level.stars[tier]!;
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(c);
      const def = evaluate(level, {}, level.seeds, tier);
      expect(starsFor(level.stars[tier]!, def.meanDelay, def.conflicts)).toBe(0);
      const opt = level.optimum![tier]!;
      const e = evaluate(level, opt.settings, level.seeds, tier);
      expect(e.meanDelay).toBeCloseTo(opt.delay, 6);
      expect(starsFor(level.stars[tier]!, e.meanDelay, e.conflicts)).toBe(3);
    }, 120000);
  }
  it('los controles de cada dificultad incluyen a los de la anterior', () => {
    const h = level.controls.hobbie!;
    const e = level.controls.entusiasta!;
    const p = level.controls.profesional!;
    for (const c of h) expect(e).toContain(c);
    for (const c of e) expect(p).toContain(c);
  });
});
