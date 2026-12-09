import { fmtNumber, hasText, t } from '../i18n';
import { CONTROLS, LEVEL_CHAPTER, positionOf, type AnyLevel } from '../levels';
import { createLineRenderer } from '../render/line';
import {
  createLineSim, evaluateLine, lineBudget, linePlanCost, linePlanOf, starsFor, LINE_DT,
  type Difficulty, type LineLevelJson, type LinePlan, type LineSim,
} from '../sim';
import { drawChart } from './chart';
import { pickExplain } from './explain';
import { learnHtml } from './learn';
import { lineReportHtml, lineScenariosHtml } from './lineReport';
import { getBest, saveBest } from './progress';
import { sound } from '../audio';

/** Lo que la pantalla de un nivel de línea necesita de la aplicación (cabecera, dificultad y navegación). */
export interface LevelHost {
  root: HTMLElement;
  params: URLSearchParams;
  difficulty: Difficulty;
  header(back: boolean): string;
  bindHeader(): void;
  tierPicker(): string;
  bindTiers(): void;
  levelName(l: AnyLevel): string;
  next(l: AnyLevel): AnyLevel | undefined;
  open(id: number): void;
  menu(): void;
}

/** Pasos de simulación por cuadro a ×1: 1 s real ≈ 30 s simulados (una corrida de 2 h dura 4 min; a ×4, 1 min). */
const STEPS_PER_FRAME = 1;
const SAMPLE_EVERY = 120; // pasos entre puntos de la gráfica (1 min simulado)

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const lineControlText = (id: string, v: number): string => {
  const def = CONTROLS[id];
  if (def.kind === 'choice') return t(`control.${id}.opt${v}`);
  if (def.unit === 'x') return t('unit.timesH', { n: fmtNumber(v, 2) });
  return fmtNumber(v, 0);
};

export function renderLineLevel(host: LevelHost, level: LineLevelJson): () => void {
  const { root, params, difficulty } = host;
  const thr = level.stars[difficulty] ?? level.stars.hobbie!;
  const controlIds = level.controls[difficulty] ?? level.controls.hobbie ?? [];
  const plan: LinePlan = linePlanOf(level);
  for (const kv of (params.get('set') ?? '').split(',').filter(Boolean)) {
    const [k, v] = kv.split(':');
    if (k in plan && Number.isFinite(Number(v))) (plan as unknown as Record<string, number>)[k] = Number(v);
  }
  const planRec = plan as unknown as Record<string, number>;
  const budget = lineBudget(level, difficulty);
  let speed = 1;
  let playing = false;
  let finished = false;
  let sim: LineSim = createLineSim(level, level.seeds[0], plan);
  let history: [number, number][] = [[0, 0]];
  let raf = 0;
  let alive = true;
  let brokenSeen = false;

  const num = (v: number, d = 0) => fmtNumber(v, d);
  const secs = (v: number) => t('unit.s', { n: num(v) });
  const own = (id: string, part: string) => (hasText(`${level.i18n}.control.${id}.${part}`) ? `${level.i18n}.control.${id}.${part}` : `control.${id}.${part}`);

  const controlsHtml = controlIds.map((id) => {
    const def = CONTROLS[id];
    const label = t(own(id, 'label'));
    const help = `<p class="help" id="h_${id}">${t(own(id, 'help'))}</p>${hasText(own(id, 'why')) ? `<p class="why"><strong>${t('controls.why')}</strong> ${t(own(id, 'why'))}</p>` : ''}`;
    if (def.kind === 'range') {
      return `<div class="ctl">
        <label class="field" for="c_${id}"><span>${label}</span><output id="o_${id}" for="c_${id}"></output></label>
        <input id="c_${id}" type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${planRec[id]}" aria-describedby="h_${id}" />
        ${help}</div>`;
    }
    const price = (o: number) => {
      const c = level.costs?.[id]?.[String(o)];
      return c ? ` <span class="price">${t('budget.price', { cost: c })}</span>` : '';
    };
    const opts = (def.options ?? []).map(
      (o) => `<button data-ctl="${id}" data-val="${o}" aria-pressed="${planRec[id] === o}">${t(`control.${id}.opt${o}`)}${price(o)}</button>`,
    ).join('');
    return `<div class="ctl" role="group" aria-labelledby="l_${id}">
      <span class="field" id="l_${id}">${label}</span><div class="row">${opts}</div>${help}</div>`;
  }).join('');

  const kpi = (id: string, key: string, wide = false) => `<div${wide ? ' class="wide" id="' + id + 'Box"' : ''}><dt>${t(key)}</dt><dd id="${id}"></dd></div>`;
  const pro = difficulty !== 'hobbie';
  const kpisHtml = [
    kpi('kTime', 'kpi.time'),
    kpi('kScore', `line.score.${level.scoring}`),
    kpi('kWait', 'line.kpi.wait'),
    kpi('kP95', 'line.kpi.p95'),
    kpi('kCv', 'line.kpi.cv'),
    kpi('kBunch', 'line.kpi.bunched'),
    level.scoring === 'cost' ? kpi('kCost', 'line.kpi.cost') : '',
    level.scoring === 'trip' || pro ? kpi('kOnboard', 'line.kpi.onboard') : '',
    pro || level.controls[difficulty]?.includes('maxDwell') ? kpi('kLeft', 'line.kpi.left') : '',
    level.incident ? kpi('kStranded', 'line.kpi.stranded') + kpi('kBlocked', 'line.kpi.blocked') : '',
  ].join('');

  root.innerHTML = `${host.header(true)}
  <main class="layout">
    <div class="leftCol">
      <section class="mapcard">
        <div class="maps"><canvas id="lineMap" class="lineMap" role="img" aria-label="${t('line.map.alt')}"></canvas></div>
        <div class="legend lineLegend" id="lineLegend"></div>
      </section>
      ${learnHtml(level.i18n, difficulty)}
    </div>
    <aside class="panel">
      <div class="card">
        <p class="eyebrow">${t('level.pos', { n: positionOf(level.id) })} · ${t('chapter.' + LEVEL_CHAPTER[level.id] + '.title')}</p>
        ${host.tierPicker()}
        <h2>${host.levelName(level)}</h2>
        ${hasText(level.i18n + '.story') ? `<p class="story"><strong>${t('story.label')}.</strong> ${t(level.i18n + '.story')}</p>` : ''}
        <p>${t(level.i18n + '.intro')}</p>
        <p class="goal">${t(level.i18n + '.goal', { s3: num(thr[0]) })}</p>
        <p class="help" id="bestLine"></p>
      </div>
      <div class="card">
        <h3>${t('controls.title')}</h3>
        ${controlsHtml}
        <p class="help">${t('line.fixedNote')}</p>
        ${budget !== undefined ? '<p class="cost" id="costLine"></p>' : ''}
        <div class="row">
          <button id="play" class="primary"></button>
          <button id="reset">${t('btn.reset')}</button>
          <button id="finish">${t('btn.finish')}</button>
        </div>
        <div class="row speed" role="group" aria-label="${t('speed.label')}">
          <span class="lbl">${t('speed.label')}</span>
          <button data-speed="1" aria-pressed="true">×1</button>
          <button data-speed="2" aria-pressed="false">×2</button>
          <button data-speed="4" aria-pressed="false">×4</button>
        </div>
        <p class="help">${t('line.speedNote')}</p>
        <p class="status" id="status" role="status"></p>
      </div>
      <div class="card dark">
        <h3>${t('kpi.title')}</h3>
        <dl class="kpis">${kpisHtml}</dl>
        <p class="chartTitle">${t(`line.chart.${level.scoring}`)}</p>
        <canvas id="chart" role="img" aria-label="${t('line.chart.alt')}"></canvas>
        <p class="chartLegend"><span class="swD"></span>${t(`line.score.${level.scoring}`)} <span class="swT"></span>${t('chart.target')} (${num(thr[0])} s)</p>
      </div>
    </aside>
  </main>
  <div class="result" id="result" role="dialog" aria-modal="true" aria-labelledby="resTitle" hidden>
    <div class="resultBox">
      <h2 id="resTitle">${t('result.title')}</h2>
      <p class="stars" id="resStars" aria-live="polite"></p>
      <p id="resReaction" class="story"></p>
      <p id="resSummary"></p>
      <p id="resRisk" class="riskText"></p>
      <div id="resReport"></div>
      <h3>${t('result.whatHappened')}</h3>
      <p id="resExplain"></p>
      <p class="help" id="resBest"></p>
      <p class="help">${t('line.result.note')}</p>
      <div class="row">
        <button id="next" class="primary">${t('btn.next')}</button>
        <button id="again">${t('btn.again')}</button>
        <button id="menu">${t('btn.menu')}</button>
      </div>
    </div>
  </div>
  <footer>${t('footer.note')}</footer>`;
  host.bindHeader();
  host.bindTiers();

  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  const put = (id: string, text: string) => {
    const el = root.querySelector<HTMLElement>('#' + id);
    if (el) el.textContent = text;
  };
  const renderer = createLineRenderer($<HTMLCanvasElement>('lineMap'), {
    clock: (h, m) => t('line.map.clock', { h, m: String(m).padStart(2, '0') }),
    headway: (m, s) => t('line.map.headway', { m, s: String(s).padStart(2, '0') }),
    stranded: (n) => t('line.map.stranded', { n }),
    broken: t('line.map.broken'),
    out: t('line.map.out'),
    back: t('line.map.back'),
  });
  const chart = $<HTMLCanvasElement>('chart');
  const chip = (cls: string, text: string) => `<span class="chip ${cls}"><i></i>${text}</span>`;

  function updateUi(): void {
    const m = sim.metrics();
    for (const id of controlIds) put('o_' + id, lineControlText(id, planRec[id]));
    $('kTime').textContent = `${mmss(Math.floor(m.time / 60))} / ${mmss(level.duration / 60)} h`;
    $('kScore').textContent = secs(m.score);
    put('kWait', secs(m.meanWait));
    put('kP95', secs(m.p95Wait));
    put('kCv', fmtNumber(m.headwayCv, 2));
    put('kBunch', t('unit.pct', { n: num(m.bunchedPct) }));
    put('kCost', t('line.unit.unitHours', { n: fmtNumber(m.unitHours, 1) }));
    put('kOnboard', secs(m.meanOnboard));
    put('kLeft', String(m.leftBehind + m.cutOff));
    put('kStranded', String(m.strandedNow));
    put('kBlocked', String(sim.line.buses.filter((b) => b.blocked).length));
    $<HTMLButtonElement>('play').textContent = finished ? t('btn.play') : playing ? t('btn.pause') : sim.ticks > 0 ? t('btn.resume') : t('btn.play');
    $('status').textContent = finished ? t('status.done') : playing ? t('status.running') : t('status.paused');
    // Leyenda: qué significa cada símbolo y el estado de la línea en este momento.
    const inc = sim.line.incident;
    const held = sim.cfg.hold ? chip('blue', t('line.legend.control', { h: mmss(sim.cfg.hold.headway) })) : chip('red', t('line.legend.noHold'));
    const state = !level.incident
      ? ''
      : inc.bus === null
        ? chip('green', t('line.legend.before', { min: Math.round(level.incident.t0 / 60) }))
        : inc.cleared
          ? chip('green', t('line.legend.cleared'))
          : chip('red', t('line.legend.blocked'));
    $('lineLegend').innerHTML = `${state}${held}${chip('dot', t('line.legend.pax'))}${chip('pause', t('line.legend.held'))}`;
    const cl = root.querySelector<HTMLElement>('#costLine');
    if (cl) {
      const cost = linePlanCost(level, plan);
      cl.textContent = t('budget.line', { cost, budget: budget as number }) + (cost > (budget as number) ? ` ${t('budget.over')}` : '');
      cl.classList.toggle('bad', cost > (budget as number));
    }
    if (inc.bus !== null && !brokenSeen) {
      brokenSeen = true;
      if (playing) sound.horn();
    }
    const b = getBest(level.id, difficulty);
    $('bestLine').textContent = b ? t('line.result.best', { n: b.stars, score: num(b.delay) }) : '';
    drawChart(chart, history, level.duration, thr[0], (s) => t('line.unit.min', { n: Math.round(s / 60) }));
  }

  function stepOnce(): void {
    sim.step();
    if (sim.ticks % SAMPLE_EVERY === 0) history.push([sim.time, sim.metrics().score]);
    if (sim.time >= level.duration) finish();
  }

  function finish(): void {
    if (finished) return;
    finished = true;
    playing = false;
    history.push([sim.time, sim.metrics().score]);
    const ev = evaluateLine(level, plan, level.seeds, difficulty);
    const stars = starsFor(thr, ev.score, ev.unresolved, ev.overBudget);
    const best = saveBest(level.id, difficulty, { stars, delay: ev.score });
    const key = pickExplain(level.explain, {
      ...planRec, stars, score: ev.score, over: ev.overBudget ? 1 : 0, unresolved: ev.unresolved,
      cutOff: ev.cutOff, leftBehind: ev.leftBehind, cv: ev.headwayCv, bunched: ev.bunchedPct,
    });
    sound.stars(stars);
    $('resReaction').textContent = t(ev.overBudget ? 'reaction.budget' : ev.unresolved > 0 ? 'reaction.unresolved' : `reaction.${stars}`);
    $('resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('resStars').setAttribute('aria-label', t('result.stars', { n: stars }));
    $('resSummary').textContent = t(`line.result.summary.${level.scoring}`, {
      runs: ev.runs.length, score: num(ev.score), wait: num(ev.meanWait), p95: num(ev.p95Wait),
      onboard: num(ev.meanOnboard), units: fmtNumber(ev.unitHours, 1), stranded: num(ev.strandedMinutes),
    });
    $('resRisk').textContent = ev.unresolved > 0 ? t('line.result.unresolved') : '';
    $('resReport').innerHTML = difficulty === 'hobbie' ? '' : difficulty === 'entusiasta' ? lineScenariosHtml(level, ev) : lineReportHtml(level, plan, ev, difficulty, controlIds);
    root.querySelector('#printReport')?.addEventListener('click', () => window.print());
    $('resExplain').textContent = t(key);
    $('resBest').textContent = t('line.result.best', { n: best.stars, score: num(best.delay) });
    const next = host.next(level);
    const canNext = stars >= 1 && !!next;
    $<HTMLButtonElement>('next').hidden = !canNext;
    $('result').hidden = false;
    $<HTMLButtonElement>(canNext ? 'next' : 'again').focus();
    updateUi();
  }

  function reset(): void {
    sim = createLineSim(level, level.seeds[0], plan);
    history = [[0, 0]];
    playing = false;
    finished = false;
    brokenSeen = false;
    $('result').hidden = true;
    renderer.draw(sim);
    updateUi();
  }

  function frame(): void {
    if (!alive) return;
    if (playing) {
      for (let n = 0; n < STEPS_PER_FRAME * speed && playing; n++) stepOnce();
      updateUi();
    }
    renderer.draw(sim);
    raf = requestAnimationFrame(frame);
  }

  root.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) =>
    inp.addEventListener('input', () => {
      planRec[inp.id.slice(2)] = Number(inp.value);
      reset();
    }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-ctl]').forEach((b) =>
    b.addEventListener('click', () => {
      planRec[b.dataset.ctl!] = Number(b.dataset.val);
      root.querySelectorAll<HTMLButtonElement>(`[data-ctl="${b.dataset.ctl}"]`).forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      reset();
    }),
  );
  $('play').addEventListener('click', () => {
    if (finished) reset();
    playing = !playing;
    updateUi();
  });
  $('reset').addEventListener('click', reset);
  $('again').addEventListener('click', () => {
    reset();
    root.querySelector<HTMLElement>('input[type=range], [data-ctl]')?.focus();
  });
  $('next').addEventListener('click', () => {
    const next = host.next(level);
    if (next) host.open(next.id);
  });
  $('menu').addEventListener('click', () => host.menu());
  $('finish').addEventListener('click', () => {
    if (finished) reset();
    while (!finished) stepOnce();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      speed = Number(b.dataset.speed);
      root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    }),
  );
  const onResize = () => {
    renderer.resize();
    renderer.draw(sim);
    updateUi();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !$('result').hidden) $('again').click();
  };
  window.addEventListener('resize', onResize);
  document.addEventListener('keydown', onKey);

  renderer.resize();
  // Utilidades para probar en el navegador: ?t=S adelanta S segundos simulados; ?auto=N arranca a ×N.
  const skip = Number(params.get('t')) || 0;
  for (let i = 0; i < skip / LINE_DT && !finished; i++) stepOnce();
  renderer.draw(sim);
  updateUi();
  raf = requestAnimationFrame(frame);
  if (params.get('auto')) {
    playing = true;
    speed = Number(params.get('auto')) || 1;
  }

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onKey);
  };
}
