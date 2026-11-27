import { t } from '../i18n';
import { LEVELS } from '../levels';
import { createRenderer } from '../render/canvas';
import { createWorld, getMetrics, step, DT, type LevelJson, type World } from '../sim';
import { drawChart } from './chart';
import { getBest, saveBest } from './progress';

const DIFFICULTY = 'hobbie';

export function mountApp(root: HTMLElement): void {
  const level: LevelJson = LEVELS[0];
  const [s3, s2, s1] = level.stars[DIFFICULTY];
  let cycle = level.default.cycle;
  let speed = 1;
  let playing = false;
  let finished = false;
  let world: World = createWorld(level, level.seed, { cycle });
  let history: [number, number][] = [[0, 0]];
  let acc = 0;
  let last = 0;

  root.innerHTML = `
  <header class="top">
    <div>
      <h1>${t('app.title')}</h1>
      <p class="sub">${t('app.subtitle')}</p>
    </div>
    <span class="badge">${t('app.maqueta')}</span>
  </header>
  <main class="layout">
    <section class="mapcard" aria-label="${t('map.alt')}">
      <canvas id="map" role="img" aria-label="${t('map.alt')}"></canvas>
      <div class="legend" id="signals" aria-live="off"></div>
    </section>
    <aside class="panel">
      <div class="card">
        <p class="eyebrow">${t('level.chapter')} · ${t('level1.difficulty')}</p>
        <h2>${t('level1.name')}</h2>
        <p>${t('level1.intro')}</p>
        <p class="goal">${t('level1.goal', { s3 })}</p>
        <p class="help" id="bestLine"></p>
      </div>
      <div class="card">
        <h3>${t('controls.title')}</h3>
        <label class="field" for="cycle">
          <span>${t('controls.cycle')}</span>
          <output id="cycleOut" for="cycle"></output>
        </label>
        <input id="cycle" type="range" min="16" max="120" step="2" value="${cycle}" aria-describedby="cycleHelp" />
        <p class="help" id="cycleHelp">${t('controls.cycleHelp')}</p>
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
        <p class="status" id="status" role="status"></p>
      </div>
      <div class="card dark">
        <h3>${t('kpi.title')}</h3>
        <dl class="kpis">
          <div><dt>${t('kpi.time')}</dt><dd id="kTime"></dd></div>
          <div><dt>${t('kpi.delay')}</dt><dd id="kDelay"></dd></div>
          <div><dt>${t('kpi.los')}</dt><dd id="kLos"></dd></div>
          <div><dt>${t('kpi.queue')}</dt><dd id="kQueue"></dd></div>
          <div><dt>${t('kpi.stops')}</dt><dd id="kStops"></dd></div>
          <div><dt>${t('kpi.served')}</dt><dd id="kServed"></dd></div>
        </dl>
        <p class="chartTitle">${t('chart.title')}</p>
        <canvas id="chart" role="img" aria-label="${t('chart.alt')}"></canvas>
        <p class="chartLegend"><span class="swD"></span>${t('kpi.delay')} <span class="swT"></span>${t('chart.target')} (${s3} s)</p>
      </div>
    </aside>
  </main>
  <div class="result" id="result" role="dialog" aria-modal="true" aria-labelledby="resTitle" hidden>
    <div class="resultBox">
      <h2 id="resTitle">${t('result.title')}</h2>
      <p class="stars" id="resStars" aria-live="polite"></p>
      <p id="resSummary"></p>
      <h3>${t('result.whatHappened')}</h3>
      <p id="resExplain"></p>
      <p class="help" id="resBest"></p>
      <button id="again" class="primary">${t('btn.again')}</button>
    </div>
  </div>
  <footer>${t('footer.note')}</footer>`;

  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  const canvas = $<HTMLCanvasElement>('map');
  const chart = $<HTMLCanvasElement>('chart');
  const renderer = createRenderer(canvas);

  const fmt = (n: number, d = 1) => n.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });

  function updateUi(): void {
    const m = getMetrics(world);
    $('cycleOut').textContent = t('controls.seconds', { n: cycle });
    $('kTime').textContent = `${Math.floor(m.time)} / ${level.duration} s`;
    $('kDelay').textContent = `${fmt(m.meanDelay)} s`;
    $('kLos').textContent = m.los;
    $('kLos').dataset.los = m.los;
    $('kQueue').textContent = `${m.maxQueue} ${t('kpi.queueUnit')}`;
    $('kStops').textContent = String(m.stops);
    $('kServed').textContent = `${m.crossed} / ${m.generated}`;
    $<HTMLButtonElement>('play').textContent = finished ? t('btn.play') : playing ? t('btn.pause') : world.ticks > 0 ? t('btn.resume') : t('btn.play');
    $('status').textContent = finished ? t('status.done') : playing ? t('status.running') : t('status.paused');
    const sig = world.intersection.signals;
    $('signals').innerHTML = (['N', 'S', 'E', 'W'] as const)
      .filter((a) => a === 'N' || a === 'E')
      .map((a) => `<span class="chip ${sig[a]}"><i></i>${a === 'N' ? 'N–S' : 'E–O'}: ${t('signal.' + sig[a])}</span>`)
      .join('');
    const b = getBest(level.id, DIFFICULTY);
    $('bestLine').textContent = b ? t('result.best', { n: b.stars, cycle: b.cycle, delay: fmt(b.delay) }) : '';
    drawChart(chart, history, level.duration, s3);
  }

  function sample(): void {
    const m = getMetrics(world);
    if (world.ticks % 50 === 0) history.push([m.time, m.meanDelay]);
  }

  function stepOnce(): void {
    step(world);
    sample();
    if (world.time >= level.duration) finish();
  }

  function finish(): void {
    if (finished) return;
    finished = true;
    playing = false;
    const m = getMetrics(world);
    history.push([m.time, m.meanDelay]);
    const stars = m.meanDelay <= s3 ? 3 : m.meanDelay <= s2 ? 2 : m.meanDelay <= s1 ? 1 : 0;
    const best = saveBest(level.id, DIFFICULTY, { stars, delay: m.meanDelay, cycle });
    const served = m.crossed / Math.max(1, m.generated);
    const kind = served < 0.93 ? 'saturated' : cycle > 90 ? 'long' : 'good';
    $('resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('resStars').setAttribute('aria-label', t('result.stars', { n: stars }));
    $('resSummary').textContent = t('result.summary', { cycle, delay: fmt(m.meanDelay), los: m.los });
    $('resExplain').textContent = t('explain.' + kind);
    $('resBest').textContent = t('result.best', { n: best.stars, cycle: best.cycle, delay: fmt(best.delay) });
    $('result').hidden = false;
    $<HTMLButtonElement>('again').focus();
    updateUi();
  }

  function reset(): void {
    world = createWorld(level, level.seed, { cycle });
    history = [[0, 0]];
    playing = false;
    finished = false;
    acc = 0;
    $('result').hidden = true;
    renderer.draw(world, 0);
    updateUi();
  }

  function frame(now: number): void {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    if (playing) {
      acc += dt * speed;
      let n = 0;
      while (acc >= DT && n < 200 && playing) {
        acc -= DT;
        stepOnce();
        n++;
      }
      updateUi();
    }
    renderer.draw(world, playing ? Math.min(acc / DT, 1) : 1);
    requestAnimationFrame(frame);
  }

  $<HTMLInputElement>('cycle').addEventListener('input', (e) => {
    cycle = Number((e.target as HTMLInputElement).value);
    reset();
  });
  $('play').addEventListener('click', () => {
    if (finished) reset();
    playing = !playing;
    updateUi();
  });
  $('reset').addEventListener('click', reset);
  $('again').addEventListener('click', () => {
    reset();
    $('cycle').focus();
  });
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
  window.addEventListener('resize', () => {
    renderer.resize();
    updateUi();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('result').hidden) $('again').click();
  });

  renderer.resize();
  updateUi();
  requestAnimationFrame(frame);
  // Utilidades para probar en el navegador: ?auto=N arranca a ×N; ?t=S adelanta S segundos simulados.
  const params = new URLSearchParams(location.search);
  const skip = Number(params.get('t')) || 0;
  for (let i = 0; i < skip / DT && !finished; i++) stepOnce();
  if (skip) {
    renderer.draw(world, 1);
    updateUi();
  }
  if (params.get('auto')) {
    playing = true;
    speed = Number(params.get('auto')) || 1;
  }
}
