import { fmtNumber, t } from '../i18n';
import { CONTROLS } from '../levels';
import { websterFor, WEBSTER, type Difficulty, type Evaluation, type LevelJson, type Settings } from '../sim';

const num = (v: number, d = 1) => (Number.isFinite(v) ? fmtNumber(v, d) : '∞');
const unit = (id: string, v: number) => {
  const u = CONTROLS[id]?.unit;
  return u === '%' ? `${num(v, 0)} %` : u === 's' ? `${num(v, Number.isInteger(v) ? 0 : 1)} s` : num(v, 0);
};
const valueText = (id: string, v: number) => (CONTROLS[id]?.kind === 'choice' ? t(`control.${id}.opt${v}`) : unit(id, v));
const label = (level: LevelJson, id: string) => t(`${level.i18n}.control.${id}.label`) !== `${level.i18n}.control.${id}.label` ? t(`${level.i18n}.control.${id}.label`) : t(`control.${id}.label`);

/** Tabla de escenarios (Entusiasta y Profesional): día normal contra día de más demanda. */
export function scenariosHtml(ev: Evaluation): string {
  const rows = ev.byScenario
    .map(
      (b) => `<tr><th scope="row">${t(b.scale === 1 ? 'report.normalDay' : 'report.peakDay', { pct: Math.round((b.scale - 1) * 100) })}</th>
        <td>${num(b.meanDelay)} s</td><td>${b.los}</td><td>${b.maxQueue}</td><td>${b.stops}</td><td>${num(b.served * 100, 0)} %</td><td>${b.conflicts}</td></tr>`,
    )
    .join('');
  return `<table class="rtable"><thead><tr><th></th><th>${t('kpi.delay')}</th><th>${t('kpi.los')}</th><th>${t('kpi.queue')}</th><th>${t('kpi.stops')}</th><th>${t('report.servedMin')}</th><th>${t('kpi.risk')}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Informe técnico de la dificultad Profesional. */
export function reportHtml(level: LevelJson, plan: Settings, ev: Evaluation, difficulty: Difficulty, controlIds: string[]): string {
  const w = websterFor(level, plan);
  const fixed = plan.mode === 0;
  const optimum = level.optimum?.[difficulty];
  const planRows = controlIds.map((id) => `<tr><th scope="row">${label(level, id)}</th><td>${valueText(id, plan[id as keyof Settings] as number)}</td></tr>`).join('');
  const phaseRows = w.phases
    .map(
      (p) => `<tr><th scope="row">${t(p.name)}</th><td>${num(p.y, 3)}</td><td>${num(p.gWebster)} s</td><td>${num(p.gPlan)} s</td>
        <td class="${p.x > 1 ? 'bad' : p.x > 0.85 ? 'warn' : 'ok'}">${num(p.x, 2)}</td></tr>`,
    )
    .join('');
  const diag =
    w.Y >= 1
      ? t('report.diagNoCapacity', { Y: num(w.Y, 2) })
      : Math.abs(plan.cycle - w.C0) <= 0.15 * w.C0
        ? t('report.diagClose', { cycle: num(plan.cycle, 0), c0: num(w.C0, 0) })
        : plan.cycle < w.C0
          ? t('report.diagShort', { cycle: num(plan.cycle, 0), c0: num(w.C0, 0) })
          : t('report.diagLong', { cycle: num(plan.cycle, 0), c0: num(w.C0, 0) });
  const vs = optimum
    ? t('report.vsBest', {
        best: num(optimum.delay),
        yours: num(ev.meanDelay),
        pct: num(((ev.meanDelay - optimum.delay) / optimum.delay) * 100, 0),
        plan: Object.entries(optimum.settings).map(([k, v]) => `${label(level, k)}: ${valueText(k, v as number)}`).join(' · '),
      })
    : '';
  return `<section class="report" id="reportDoc" aria-label="${t('report.title')}">
    <h3>${t('report.title')}: ${t(level.i18n + '.name')}</h3>
    <p class="help">${t('report.assumptions', { s: WEBSTER.saturation, l1: WEBSTER.startupLost, e: WEBSTER.yellowExtension, seeds: level.seeds.length, dur: level.duration })}</p>
    <h4>${t('report.plan')}</h4>
    <table class="rtable"><tbody>${planRows}</tbody></table>
    <h4>${t('report.webster')}</h4>
    ${fixed ? '' : `<p class="help">${t('report.websterActuated')}</p>`}
    <table class="rtable"><thead><tr><th>${t('report.phase')}</th><th>y = q/s</th><th>${t('report.gWebster')}</th><th>${t('report.gPlan')}</th><th>x = y·C/g</th></tr></thead><tbody>${phaseRows}</tbody></table>
    <p>Y = ${num(w.Y, 3)} · L = ${num(w.L, 0)} s · C₀ = (1,5·L + 5)/(1 − Y) = <strong>${num(w.C0, 0)} s</strong> · ${t('report.planCycle')}: ${num(plan.cycle, 0)} s</p>
    <p>${diag}</p>
    <h4>${t('report.results')}</h4>
    ${scenariosHtml(ev)}
    ${vs ? `<p>${vs}</p>` : ''}
    <h4>${t('report.useTitle')}</h4>
    <p class="help">${t('report.use')}</p>
    <p class="noprint"><button id="printReport" class="primary">${t('report.print')}</button></p>
  </section>`;
}
