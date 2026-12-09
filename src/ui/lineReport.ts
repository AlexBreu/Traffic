import { fmtNumber, hasText, t } from '../i18n';
import { lineControlText } from './lineLevel';
import { lineBudget, lineInputOf, linePlanOf, nominalCycle, LINE_DEFAULTS, type Difficulty, type LineEvaluation, type LineLevelJson, type LinePlan } from '../sim';

const num = (v: number, d = 0) => (Number.isFinite(v) ? fmtNumber(v, d) : '∞');
const label = (level: LineLevelJson, id: string) => t(hasText(`${level.i18n}.control.${id}.label`) ? `${level.i18n}.control.${id}.label` : `control.${id}.label`);

/** Tabla de escenarios (Entusiasta y Profesional): día normal contra día de más demanda. */
export function lineScenariosHtml(level: LineLevelJson, ev: LineEvaluation): string {
  const inc = !!level.incident;
  const rows = ev.byScenario
    .map(
      (b) => `<tr><th scope="row">${t(b.scale === 1 ? 'report.normalDay' : 'line.report.peakDay', { pct: Math.round((b.scale - 1) * 100) })}</th>
        <td>${num(b.score)} s</td><td>${num(b.meanWait)} s</td><td>${num(b.p95Wait)} s</td><td>${num(b.headwayCv, 2)}</td><td>${num(b.bunchedPct)} %</td><td>${num(b.meanOnboard)} s</td><td>${num(b.leftBehind + b.cutOff)}</td>${inc ? `<td>${num(b.strandedMinutes)}</td>` : ''}</tr>`,
    )
    .join('');
  return `<div class="tableWrap"><table class="rtable"><thead><tr><th></th><th>${t(`line.score.${level.scoring}`)}</th><th>${t('line.kpi.wait')}</th><th>${t('line.kpi.p95')}</th><th>${t('line.kpi.cv')}</th><th>${t('line.kpi.bunched')}</th><th>${t('line.kpi.onboard')}</th><th>${t('line.kpi.left')}</th>${inc ? `<th>${t('line.report.strandedMin')}</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** Informe técnico de la dificultad Profesional para un nivel de línea: plan, supuestos declarados, teoría y resultados. */
export function lineReportHtml(level: LineLevelJson, plan: LinePlan, ev: LineEvaluation, difficulty: Difficulty, controlIds: string[]): string {
  const full = linePlanOf(level, plan);
  const rec = full as unknown as Record<string, number>;
  const input = lineInputOf(level, { ...full, demandScale: 1 });
  const cycle = nominalCycle(input);
  const H = input.headway as number;
  const normal = ev.byScenario[0];
  const formula = (normal.headwayMean / 2) * (1 + normal.headwayCv ** 2);
  const shown = [...new Set(['buses', 'hold', ...(full.hold === 1 ? ['slack'] : []), ...controlIds])];
  const planRows = shown.map((id) => `<tr><th scope="row">${label(level, id)}${controlIds.includes(id) ? '' : ` <span class="help">(${t('line.report.fixed')})</span>`}</th><td>${lineControlText(id, rec[id])}</td></tr>`).join('');
  const budget = lineBudget(level, difficulty);
  const optimum = level.optimum?.[difficulty];
  const vs = optimum
    ? t('line.report.vsBest', {
        best: num(optimum.delay),
        yours: num(ev.score),
        pct: num(((ev.score - optimum.delay) / optimum.delay) * 100),
        plan: Object.entries(optimum.settings).map(([k, v]) => `${label(level, k)}: ${lineControlText(k, v as number)}`).join(' · '),
      })
    : '';
  const inc = level.incident;
  return `<section class="report lineReport" id="reportDoc" aria-label="${t('report.title')}">
    <h3>${t('report.title')}: ${t(level.i18n + '.name')}</h3>
    <p class="help">${t('line.report.assumptions', {
      km: num(level.line.length / 1000, 1), stops: level.line.stops, demand: num(level.line.demand, 1), alight: num(level.line.alight * 100),
      kmh: num((level.line.speed ?? LINE_DEFAULTS.speed) * 3.6), cap: level.line.capacity ?? LINE_DEFAULTS.capacity,
      door: LINE_DEFAULTS.doorTime, board: LINE_DEFAULTS.boardTime, alightT: LINE_DEFAULTS.alightTime,
      seeds: level.seeds.length, hours: num(level.duration / 3600, 1),
    })}</p>
    <p class="help">${t(`line.report.score.${level.scoring}`, { w: level.unitWeight ?? 0 })}</p>
    ${inc ? `<p class="help">${t('line.report.incident', { t0: Math.round(inc.t0 / 60), tow1: Math.round(inc.towClear['1'] / 60), tow2: Math.round(inc.towClear['2'] / 60), relief: Math.round(inc.reliefArrive / 60), transfer: inc.transfer, turn: Math.round(inc.turnTime / 60) })}</p>` : ''}
    <h4>${t('report.plan')}</h4>
    <table class="rtable"><tbody>${planRows}${budget !== undefined ? `<tr><th scope="row">${t('line.report.cost')}</th><td class="${ev.overBudget ? 'bad' : 'ok'}">${t('budget.line', { cost: ev.cost, budget })}</td></tr>` : ''}</tbody></table>
    <h4>${t('line.report.theory')}</h4>
    <p>${t('line.report.cycle', { c: num(cycle), n: full.buses, h: num(H), half: num(H / 2) })}</p>
    <p>${t('line.report.formula', { hobs: num(normal.headwayMean), cv: num(normal.headwayCv, 2), f: num(formula), wait: num(normal.meanWait) })}</p>
    <p class="help">${t(full.hold === 1 ? 'line.report.formulaHold' : 'line.report.formulaFree')}</p>
    <h4>${t('report.results')}</h4>
    ${lineScenariosHtml(level, ev)}
    ${ev.unresolved > 0 ? `<p class="bad">${t('line.result.unresolved')}</p>` : ''}
    ${vs ? `<p>${vs}</p>` : ''}
    <h4>${t('report.useTitle')}</h4>
    <p class="help">${t('line.report.use')}</p>
    <p class="noprint"><button id="printReport" class="primary">${t('report.print')}</button></p>
  </section>`;
}
