import { describe, expect, it } from 'vitest';
import { CAMPAIGN, CHAPTERS, CONTROLS, LEVELS, LEVEL_CHAPTER, LINE_LEVELS, isLineLevel, positionOf } from '../src/levels';
import { createLineSim, evaluateLine, lineBudget, linePlanOf, starsFor, LINE_DT, type Difficulty, type LineEvaluation, type LineLevelJson, type LinePlan } from '../src/sim';
import { learnHtml, learnSources } from '../src/ui/learn';
import es from '../src/i18n/es.json';

const dict = es as Record<string, string>;
const TIERS: Difficulty[] = ['hobbie', 'entusiasta', 'profesional'];
const byId = (id: number) => LINE_LEVELS.find((l) => l.id === id)!;
const stars = (level: LineLevelJson, tier: Difficulty, e: LineEvaluation) => starsFor(level.stars[tier]!, e.score, e.unresolved, e.overBudget);
const run = (level: LineLevelJson, plan: Partial<LinePlan>, seed: number, seconds: number) => {
  const sim = createLineSim(level, seed, plan);
  for (let i = 0; i < seconds / LINE_DT; i++) sim.step();
  return sim;
};

/**
 * Fuentes que docs/investigacion-queretaro.md marca como abiertas y leídas (columna «Abierto: Sí» de su
 * tabla; entre corchetes, su número). Las tarjetas «Aprende» del capítulo solo pueden enlazar a estas.
 */
const VERIFICADAS = new Set([
  'https://www.ocf.berkeley.edu/~xuanyg/doc/Xuan_Argote_Daganzo_2011_TR-B.pdf', // [23]
  'https://ops.fhwa.dot.gov/tim/', // [30]
  'https://ops.fhwa.dot.gov/publications/fhwahop10010/presentation.htm', // [31]
  'https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/part6.pdf', // [32]
  'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf', // [38]
  'https://www.gob.mx/cms/uploads/sedatu/ENAMOV_VF.pdf', // [39]
  'https://municipiodequeretaro.gob.mx/wp-content/uploads/2021/11/Reglamento_de_consulta_rapida.pdf', // [42]
]);
/** Fuentes que la investigación NO pudo abrir (o de las que solo leyó el resumen): no se enlazan. */
const NO_ABIERTAS = ['nap.nationalacademies.org', 'its.berkeley.edu', 'ideas.repec.org', 'link.springer.com', 'worldtransitresearch.info', 'itdp.org', 'justia.com'];

describe('campaña con el capítulo de transporte público', () => {
  it('los cruces siguen siendo los mismos 15 niveles, en el mismo orden (los dorados no cambian)', () => {
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 14, 9, 11, 16, 12, 13, 15]);
    expect(LEVELS.some((l) => isLineLevel(l))).toBe(false);
  });
  it('los niveles de línea van al final, con ids nuevos y estables, en el capítulo 6', () => {
    expect(LINE_LEVELS.map((l) => l.id)).toEqual([17, 18, 19]);
    expect(CAMPAIGN.map((l) => l.id)).toEqual([...LEVELS.map((l) => l.id), 17, 18, 19]);
    expect(new Set(CAMPAIGN.map((l) => l.id)).size).toBe(CAMPAIGN.length);
    for (const l of LINE_LEVELS) expect(LEVEL_CHAPTER[l.id]).toBe(6);
    const ch = CAMPAIGN.map((l) => LEVEL_CHAPTER[l.id]);
    for (let i = 1; i < ch.length; i++) expect(ch[i]).toBeGreaterThanOrEqual(ch[i - 1]);
    expect(positionOf(17)).toBe(16);
    expect(CHAPTERS[CHAPTERS.length - 1].levels.map((l) => l.id)).toEqual([17, 18, 19]);
    expect(dict['chapter.6.title']).toBeTruthy();
    expect(dict['chapter.6.intro']).toBeTruthy();
  });
});

describe.each(LINE_LEVELS.map((l) => [l.id, l] as const))('nivel de línea %i', (_id, level) => {
  it('carga y corre: genera pasajeros, los sube y da un puntaje finito', () => {
    const m = run(level, {}, level.seeds[0], 1200).metrics();
    expect(m.time).toBeCloseTo(1200, 6);
    expect(m.generated).toBeGreaterThan(200);
    expect(m.boarded).toBeGreaterThan(0);
    expect(Number.isFinite(m.score)).toBe(true);
    expect(m.score).toBeGreaterThan(0);
  });

  it('es determinista: misma semilla y mismo plan, mismo resultado; otra semilla, otro', () => {
    const plan = level.optimum!.hobbie!.settings;
    expect(run(level, plan, 3, 2400).metrics()).toEqual(run(level, plan, 3, 2400).metrics());
    expect(run(level, plan, 3, 2400).metrics().score).not.toBe(run(level, plan, 4, 2400).metrics().score);
    expect(evaluateLine(level, plan).score).toBe(evaluateLine(level, plan).score);
  });

  it('las llegadas de pasajeros no dependen del plan (comparaciones pareadas)', () => {
    const a = run(level, {}, 2, 1500).metrics();
    const b = run(level, level.optimum!.profesional!.settings, 2, 1500).metrics();
    expect(b.generated).toBe(a.generated);
  });

  for (const tier of TIERS) {
    it(`${tier}: controles válidos, umbrales ordenados, el plan por defecto no aprueba y el mejor plan hallado da 3 estrellas`, () => {
      const ids = level.controls[tier]!;
      expect(ids.length).toBeGreaterThan(0);
      const defaults = linePlanOf(level) as unknown as Record<string, number>;
      for (const c of ids) {
        const def = CONTROLS[c];
        expect(def, c).toBeDefined();
        if (def.kind === 'range') {
          expect(defaults[c]).toBeGreaterThanOrEqual(def.min!);
          expect(defaults[c]).toBeLessThanOrEqual(def.max!);
        } else expect(def.options).toContain(defaults[c]);
      }
      const [a, b, c] = level.stars[tier]!;
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(c);
      expect(stars(level, tier, evaluateLine(level, {}, level.seeds, tier))).toBe(0);
      const opt = level.optimum![tier]!;
      for (const k of Object.keys(opt.settings)) expect(ids).toContain(k);
      const e = evaluateLine(level, opt.settings, level.seeds, tier);
      expect(e.score).toBeCloseTo(opt.delay, 6);
      expect(e.overBudget).toBe(false);
      expect(e.unresolved).toBe(0);
      expect(stars(level, tier, e)).toBe(3);
    }, 60000);
  }

  it('los controles de cada dificultad incluyen a los de la anterior', () => {
    for (const c of level.controls.hobbie!) expect(level.controls.entusiasta).toContain(c);
    for (const c of level.controls.entusiasta!) expect(level.controls.profesional).toContain(c);
  });

  it('todos los textos existen en es: nombre, historia, meta, notas por dificultad y «¿Qué pasó?»', () => {
    const p = level.i18n;
    const keys = [`${p}.name`, `${p}.concept`, `${p}.story`, `${p}.intro`, `${p}.goal`, ...TIERS.map((d) => `${p}.tier.${d}`), ...level.explain.map((r) => r.key),
      `line.score.${level.scoring}`, `line.chart.${level.scoring}`, `line.result.summary.${level.scoring}`, `line.report.score.${level.scoring}`];
    for (const k of keys) expect(dict[k], k).toBeTruthy();
    expect(dict[`${p}.goal`]).toContain('{s3}');
    expect(dict[`${p}.story`]).not.toMatch(/Querétaro|Qrobús|León/);
    expect(level.explain[level.explain.length - 1].when).toBeUndefined();
    for (const c of level.controls.profesional!) {
      expect(dict[`control.${c}.label`], c).toBeTruthy();
      expect(dict[`control.${c}.help`], c).toBeTruthy();
    }
  });

  it('tarjeta «Aprende»: todas las secciones, enlaces https y solo fuentes abiertas por la investigación', () => {
    const p = level.i18n + '.learn.';
    const html = learnHtml(level.i18n, 'hobbie');
    for (const k of ['what', 'why', 'how', 'practice', 'mexico', 'limits']) {
      expect(dict[p + k], p + k).toBeTruthy();
      expect(html).toContain(`<strong>${dict['learn.' + k]}</strong>`);
    }
    const sources = learnSources(level.i18n);
    expect(sources.length).toBeGreaterThan(0);
    expect(Object.keys(dict).filter((k) => k.startsWith(p + 'source.'))).toHaveLength(sources.length * 2);
    const hrefs = [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>/g)];
    expect(hrefs).toHaveLength(sources.length);
    for (const m of hrefs) {
      expect(m[1]).toMatch(/^https:\/\//);
      expect(VERIFICADAS.has(m[1].replace(/&amp;/g, '&')), m[1]).toBe(true);
      expect(m[0]).toContain('target="_blank"');
      expect(m[0]).toContain('rel="noopener"');
    }
    expect(html).not.toMatch(/http:\/\//);
    for (const h of NO_ABIERTAS) expect(html).not.toContain(h);
    expect(html).not.toMatch(/level\d+\.learn\.|(?<![\w.])learn\.\w+|tier\.\w+\.desc/);
    // Lo que no tiene fuente abierta se dice con la frase del juego, no se calla.
    expect(dict[p + 'practice'] + dict[p + 'mexico'] + dict[p + 'limits']).toContain('sin fuente verificada');
    // Los datos son de una línea ficticia y los supuestos se declaran.
    expect(dict[p + 'limits']).toMatch(/supuesto/i);
  });
});

describe('lo que enseña cada nivel (día normal, semillas del nivel)', () => {
  it('17: con la línea regulada, más unidades dan menos espera y más costo; el costo por pasajero tiene un mínimo interior', () => {
    const level = byId(17);
    const fleets = CONTROLS.buses.grid;
    const evs = fleets.map((n) => evaluateLine(level, { buses: n }));
    for (let i = 1; i < evs.length; i++) {
      expect(evs[i].meanWait).toBeLessThan(evs[i - 1].meanWait);
      expect(evs[i].unitHours).toBeGreaterThan(evs[i - 1].unitHours);
    }
    const best = evs.reduce((a, b) => (b.score < a.score ? b : a));
    const k = evs.indexOf(best);
    expect(k).toBeGreaterThan(0);
    expect(k).toBeLessThan(evs.length - 1);
    // Los dos extremos de la flota quedan lejos del mínimo: no es un empate.
    expect(evs[0].score).toBeGreaterThan(best.score * 1.3);
    expect(evs[evs.length - 1].score).toBeGreaterThan(best.score * 1.3);
    // La línea regulada es regular: por eso la espera sigue a H/2 y no al amontonamiento.
    expect(best.headwayCv).toBeLessThan(0.15);
  }, 60000);

  it('18: sin control la línea se amontona; la retención la regula, y la holgura tiene un óptimo interior', () => {
    const level = byId(18);
    const off = evaluateLine(level, { hold: 0 });
    expect(off.headwayCv).toBeGreaterThan(1);
    expect(off.bunchedPct).toBeGreaterThan(25);
    const at = (slack: number) => evaluateLine(level, { hold: 1, slack });
    const tight = at(1);
    const good = at(1.1);
    const loose = at(1.5);
    expect(good.headwayCv).toBeLessThan(0.15);
    expect(good.bunchedPct).toBe(0);
    expect(good.meanWait).toBeLessThan(off.meanWait / 3);
    // Poca holgura no aguanta y mucha hace lento el viaje: el mejor valor no está en ningún borde.
    expect(good.score).toBeLessThan(tight.score * 0.9);
    expect(good.score).toBeLessThan(loose.score * 0.9);
    expect(loose.meanOnboard).toBeGreaterThan(good.meanOnboard * 1.2);
    // Un tope de parada demasiado corto deja gente abajo y empeora todo.
    const cap = evaluateLine(level, { hold: 1, slack: 1.1, maxDwell: 20 });
    expect(cap.cutOff).toBeGreaterThan(500);
    expect(cap.score).toBeGreaterThan(good.score * 2);
  }, 60000);

  it('19: sin grúa el incidente no se resuelve; pasarse del presupuesto no aprueba; con poco presupuesto gana despejar rápido', () => {
    const level = byId(19);
    const none = evaluateLine(level, {});
    expect(none.unresolved).toBeGreaterThan(0);
    const noTow = evaluateLine(level, { relief: 1, shortTurn: 1 });
    expect(noTow.unresolved).toBeGreaterThan(0);
    expect(stars(level, 'hobbie', noTow)).toBe(0);
    const all = evaluateLine(level, { tow: 2, relief: 1, shortTurn: 1 });
    expect(all.unresolved).toBe(0);
    expect(all.overBudget).toBe(true);
    expect(stars(level, 'hobbie', all)).toBe(0);
    expect(lineBudget(level, 'hobbie')).toBe(30);
    expect(lineBudget(level, 'profesional')).toBe(40);
    const fast = evaluateLine(level, { tow: 2 });
    const slow = evaluateLine(level, { tow: 1 });
    const slowRelief = evaluateLine(level, { tow: 1, relief: 1 });
    const slowTurn = evaluateLine(level, { tow: 1, shortTurn: 1 });
    for (const e of [fast, slow, slowRelief, slowTurn]) expect(e.overBudget).toBe(false);
    expect(fast.score).toBeLessThan(slowRelief.score * 0.9);
    expect(fast.score).toBeLessThan(slowTurn.score * 0.9);
    expect(slowRelief.score).toBeLessThan(slow.score * 0.7);
    expect(slowTurn.score).toBeLessThan(slow.score * 0.7);
    // El relevo recoge a los varados: menos minutos-pasajero varados que con la grúa sola.
    expect(slowRelief.strandedMinutes).toBeLessThan(slow.strandedMinutes);
    // Antes de la avería no pasa nada raro: la línea regulada corre sin unidades detenidas.
    const before = run(level, {}, 1, level.incident!.t0 - 10);
    expect(before.line.incident.bus).toBeNull();
    expect(before.metrics().maxBlocked).toBe(0);
  }, 60000);
});
