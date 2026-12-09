import { fmtNumber, getLocale, hasText, initLocale, LOCALES, setLocale, t, type Locale } from '../i18n';
import { CAMPAIGN, CHAPTERS, CONTROLS, LEVEL_CHAPTER, isLineLevel, positionOf, type AnyLevel } from '../levels';
const chapterOf = (id: number) => LEVEL_CHAPTER[id];
import { createRenderer, type Renderer } from '../render/canvas';
import {
  createSimulation, DEFAULT_SETTINGS, DETECTOR_ZONE, effectiveLevel, evaluate, planCost, phasesOf, starsFor, zoneOccupied, DT,
  type Difficulty, type LevelJson, type Settings, type Simulation, type World,
} from '../sim';
import { drawChart } from './chart';
import { pickExplain } from './explain';
import { learnHtml } from './learn';
import { renderLineLevel } from './lineLevel';
import { getBest, saveBest } from './progress';
import { reportHtml, scenariosHtml } from './report';
import { sound } from '../audio';

const TIERS: Difficulty[] = ['hobbie', 'entusiasta', 'profesional'];
const TIER_STORE = 'traffic.difficulty.v1';
type Screen = { name: 'menu' } | { name: 'level'; id: number };

export function mountApp(root: HTMLElement): void {
  initLocale();
  document.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  const params = new URLSearchParams(location.search);
  const unlockAll = params.has('unlock');
  let difficulty: Difficulty = 'hobbie';
  try {
    const saved = params.get('dif') ?? localStorage.getItem(TIER_STORE);
    if (TIERS.includes(saved as Difficulty)) difficulty = saved as Difficulty;
  } catch {
    /* sin almacenamiento */
  }
  const setDifficulty = (d: Difficulty) => {
    difficulty = d;
    try {
      localStorage.setItem(TIER_STORE, d);
    } catch {
      /* sin almacenamiento */
    }
  };
  const startLevel = Number(params.get('nivel')) || 0;
  let screen: Screen = CAMPAIGN.some((l) => l.id === startLevel) ? { name: 'level', id: startLevel } : { name: 'menu' };
  let cleanup: (() => void) | null = null;

  const isUnlocked = (l: AnyLevel): boolean =>
    unlockAll || CAMPAIGN.indexOf(l) === 0 || TIERS.some((d) => (getBest(CAMPAIGN[CAMPAIGN.indexOf(l) - 1].id, d)?.stars ?? 0) >= 1);
  const levelName = (l: AnyLevel) => t(l.i18n + '.name').replace(/^\d+\.\s*/, '');

  function header(back: boolean): string {
    const langs = LOCALES.length > 1
      ? LOCALES.map((l) => `<button data-lang="${l}" aria-pressed="${l === getLocale()}" lang="${l}">${t('lang.' + l)}</button>`).join('')
      : '';
    return `<header class="top">
      <div>
        <h1>${t('app.title')}</h1>
        <p class="sub">${t('app.subtitle')}</p>
      </div>
      <div class="topRight">
        ${back ? `<button id="toMenu">← ${t('menu.back')}</button>` : ''}
        <div class="row snd" role="group" aria-label="${t('sound.fx')} / ${t('sound.music')}">
          <button data-snd="fx" aria-pressed="${sound.fx}">${t('sound.fx')}: ${t(sound.fx ? 'sound.on' : 'sound.off')}</button>
          <button data-snd="music" aria-pressed="${sound.music}">${t('sound.music')}: ${t(sound.music ? 'sound.on' : 'sound.off')}</button>
        </div>
        ${langs ? `<div class="row lang" role="group" aria-label="${t('lang.label')}">${langs}</div>` : ''}
        <span class="badge">${t('app.maqueta')}</span>
      </div>
    </header>`;
  }

  function bindHeader(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        setLocale(b.dataset.lang as Locale);
        render();
      }),
    );
    root.querySelector('#toMenu')?.addEventListener('click', () => go({ name: 'menu' }));
    root.querySelectorAll<HTMLButtonElement>('[data-snd]').forEach((b) =>
      b.addEventListener('click', () => {
        sound.unlock();
        const on = b.getAttribute('aria-pressed') !== 'true';
        if (b.dataset.snd === 'fx') sound.setFx(on);
        else sound.setMusic(on);
        b.setAttribute('aria-pressed', String(on));
        b.textContent = `${t('sound.' + b.dataset.snd)}: ${t(on ? 'sound.on' : 'sound.off')}`;
      }),
    );
  }

  function go(s: Screen): void {
    screen = s;
    render();
    window.scrollTo(0, 0);
  }

  function render(): void {
    cleanup?.();
    cleanup = null;
    if (screen.name === 'menu') renderMenu();
    else {
      const level = CAMPAIGN.find((l) => l.id === (screen as { id: number }).id)!;
      // Los niveles de línea de transporte tienen su propia pantalla (otro motor, otro dibujo y otros datos).
      cleanup = isLineLevel(level)
        ? renderLineLevel(
            {
              root, params, difficulty, header, bindHeader, tierPicker, bindTiers, levelName,
              next: (l) => CAMPAIGN[CAMPAIGN.indexOf(l) + 1],
              open: (id) => go({ name: 'level', id }),
              menu: () => go({ name: 'menu' }),
            },
            level,
          )
        : renderLevel(level);
    }
  }

  // ---------- Menú de niveles ----------
  const stars3 = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
  function tierPicker(): string {
    return `<div class="tiers" role="group" aria-label="${t('tier.label')}">${TIERS.map(
      (d) => `<button data-tier="${d}" aria-pressed="${d === difficulty}"><strong>${t('tier.' + d)}</strong><span>${t('tier.' + d + '.short')}</span></button>`,
    ).join('')}</div>`;
  }
  function bindTiers(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((b) =>
      b.addEventListener('click', () => {
        setDifficulty(b.dataset.tier as Difficulty);
        render();
      }),
    );
  }
  function renderMenu(): void {
    const card = (l: AnyLevel) => {
      const open = isUnlocked(l);
      const best = getBest(l.id, difficulty);
      const label = best ? t('menu.stars', { n: best.stars }) : t('menu.noStars');
      const others = TIERS.filter((d) => d !== difficulty)
        .map((d) => `<span title="${t('tier.' + d)}">${t('tier.' + d + '.letter')} ${stars3(getBest(l.id, d)?.stars ?? 0)}</span>`)
        .join(' ');
      return `<li>
        <button class="levelCard" data-level="${l.id}" ${open ? '' : 'disabled'} aria-describedby="d${l.id}">
          <span class="num">${positionOf(l.id)}</span>
          <span class="lname">${levelName(l)}</span>
          <span class="lconcept">${t(l.i18n + '.concept')}</span>
          <span class="lstars" aria-label="${label}">${stars3(best?.stars ?? 0)}</span>
          <span class="lothers">${others}</span>
          <span class="lstate" id="d${l.id}">${open ? label : t('menu.locked')}</span>
        </button>
      </li>`;
    };
    const cards = CHAPTERS.map(
      (c) => `<section class="chapter"><h3>${t('chapter.' + c.n + '.title')}</h3><p class="menuIntro">${t('chapter.' + c.n + '.intro')}</p><ol class="levels">${c.levels.map(card).join('')}</ol></section>`,
    ).join('');
    root.innerHTML = `${header(false)}
      <main class="menu">
        <h2>${t('app.title')}</h2>
        <p class="menuIntro">${t('story.city')}</p>
        <p class="menuIntro">${t('menu.intro')}</p>
        ${tierPicker()}
        <p class="menuIntro" id="tierDesc">${t('tier.' + difficulty + '.desc')}</p>
        ${cards}
      </main>
      <footer>${t('footer.note')}</footer>`;
    bindHeader();
    root.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((b) =>
      b.addEventListener('click', () => {
        setDifficulty(b.dataset.tier as Difficulty);
        render();
      }),
    );
    root.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) =>
      b.addEventListener('click', () => go({ name: 'level', id: Number(b.dataset.level) })),
    );
  }

  // ---------- Pantalla de nivel ----------
  function renderLevel(level: LevelJson): () => void {
    const thr = level.stars[difficulty] ?? level.stars.hobbie!;
    const controlIds = level.controls[difficulty] ?? level.controls.hobbie ?? [];
    const plan: Settings = { ...DEFAULT_SETTINGS, ...level.defaults };
    // Utilidad para probar: ?set=form:1,cycle:60 fija valores del plan.
    for (const kv of (params.get('set') ?? '').split(',').filter(Boolean)) {
      const [k, v] = kv.split(':');
      if (k in plan && Number.isFinite(Number(v))) (plan as unknown as Record<string, number>)[k] = Number(v);
    }
    let speed = 1;
    let playing = false;
    let finished = false;
    let sim: Simulation = createSimulation(level, level.seeds[0], plan);
    let world: World = sim.worlds[0];
    let history: [number, number][] = [[0, 0]];
    let acc = 0;
    let last = 0;
    let raf = 0;
    let alive = true;
    let lastSig = '';
    let lastRisk = 0;

    const num = (v: number) => fmtNumber(v, Number.isInteger(v) ? 0 : 1);
    const unitText = (id: string, v: number) => {
      const u = CONTROLS[id].unit;
      return u === '%' ? t('unit.pct', { n: num(v) }) : u === 's' ? t('unit.s', { n: num(v) }) : num(v);
    };

    function actuatedPanel(): string {
      const mk = (cls: string) => `<b class="mk ${cls}" id="mk_${cls}"></b>`;
      return `<section class="card act" id="actCard" aria-label="${t('act.title')}">
        <h3>${t('act.title')}</h3>
        <p class="actState" id="actState" role="status"></p>
        <div class="meter"><span class="lbl">${t('act.green')}</span><div class="track"><i id="mGreen"></i>${mk('min')}${mk('max')}</div><output id="mGreenT"></output></div>
        <div class="meter"><span class="lbl">${t('act.gap')}</span><div class="track"><i id="mGap" class="gap"></i>${mk('ext')}</div><output id="mGapT"></output></div>
        <ul class="calls"><li id="callA"></li><li id="callB"></li></ul>
        <p class="help">${t('act.steps')}</p>
      </section>`;
    }

    const controlsHtml = controlIds.map((id) => {
      const def = CONTROLS[id];
      // Un nivel puede dar su propio texto a un control (p. ej. «calle principal» en el cruce en T).
      const own = (part: string) => (hasText(`${level.i18n}.control.${id}.${part}`) ? `${level.i18n}.control.${id}.${part}` : `control.${id}.${part}`);
      const label = t(own('label'));
      const help = `<p class="help" id="h_${id}">${t(own('help'))}</p>${hasText(own('why')) ? `<p class="why"><strong>${t('controls.why')}</strong> ${t(own('why'))}</p>` : ''}`;
      if (def.kind === 'range') {
        return `<div class="ctl">
          <label class="field" for="c_${id}"><span>${label}</span><output id="o_${id}" for="c_${id}"></output></label>
          <input id="c_${id}" type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${plan[id as keyof Settings]}" aria-describedby="h_${id}" />
          ${help}</div>`;
      }
      const opts = (def.options ?? []).map(
        (o) => `<button data-ctl="${id}" data-val="${o}" aria-pressed="${plan[id as keyof Settings] === o}">${t(`control.${id}.opt${o}`)}</button>`,
      ).join('');
      return `<div class="ctl" role="group" aria-labelledby="l_${id}">
        <span class="field" id="l_${id}">${label}</span><div class="row">${opts}</div>${help}</div>`;
    }).join('');

    root.innerHTML = `${header(true)}
    <main class="layout">
      <div class="leftCol">
        <section class="mapcard">
          <div class="maps n${level.network?.count ?? 1}">${Array.from({ length: level.network?.count ?? 1 }, (_, i) => `<canvas id="map${i}" role="img" aria-label="${t('map.alt')}"></canvas>`).join('')}</div>
          <div class="legend" id="signals"></div>
        </section>
        ${learnHtml(level.i18n, difficulty)}
        ${level.defaults.mode === 1 || controlIds.includes('mode') ? actuatedPanel() : ''}
      </div>
      <aside class="panel">
        <div class="card">
          <p class="eyebrow">${t('level.pos', { n: positionOf(level.id) })} · ${t('chapter.' + chapterOf(level.id) + '.title')}</p>
          ${tierPicker()}
          <h2>${levelName(level)}</h2>
          ${hasText(level.i18n + '.story') ? `<p class="story"><strong>${t('story.label')}.</strong> ${t(level.i18n + '.story')}</p>` : ''}
          <p>${t(level.i18n + '.intro')}</p>
          <p class="goal">${t(level.i18n + '.goal', { s3: num(thr[0]) })}</p>
          <p class="help" id="bestLine"></p>
        </div>
        <div class="card">
          <h3>${t('controls.title')}</h3>
          ${controlsHtml}
          <p class="help">${t('controls.fixedNote')}</p>
          ${level.budget !== undefined ? '<p class="cost" id="costLine"></p>' : ''}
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
            <div><dt>${level.peds || level.scoring === 'persons' ? t('kpi.scoreDelay') : t('kpi.delay')}</dt><dd id="kDelay"></dd></div>
            ${difficulty !== 'hobbie' ? `<div><dt>${t('kpi.los')}</dt><dd id="kLos"></dd></div>
            <div><dt>${t('kpi.queue')}</dt><dd id="kQueue"></dd></div>
            <div><dt>${t('kpi.stops')}</dt><dd id="kStops"></dd></div>` : ''}
            <div><dt>${t('kpi.served')}</dt><dd id="kServed"></dd></div>
            ${difficulty === 'profesional' ? `<div><dt>${t('kpi.flow')}</dt><dd id="kFlow"></dd></div>` : ''}
            ${level.special?.some((x) => x.kind === 'bus') ? `<div><dt>${t('kpi.busDelay')}</dt><dd id="kBus"></dd></div>` : ''}
            ${level.special?.some((x) => x.kind === 'amb') ? `<div><dt>${t('kpi.ambDelay')}</dt><dd id="kAmb"></dd></div>` : ''}
            ${level.peds ? `<div><dt>${t('kpi.pedDelay')}</dt><dd id="kPed"></dd></div><div><dt>${t('kpi.pedRisk')}</dt><dd id="kPedRisk"></dd></div>` : ''}
            <div class="wide" id="riskBox"><dt>${t('kpi.risk')}</dt><dd id="kRisk"></dd></div>
          </dl>
          <p class="chartTitle">${t('chart.title')}</p>
          <canvas id="chart" role="img" aria-label="${t('chart.alt')}"></canvas>
          <p class="chartLegend"><span class="swD"></span>${t('kpi.delay')} <span class="swT"></span>${t('chart.target')} (${num(thr[0])} s)</p>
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
        <p id="resCompare" class="compare"></p>
        <div id="resReport"></div>
        <h3>${t('result.whatHappened')}</h3>
        <p id="resExplain"></p>
        <p class="help" id="resBest"></p>
        <p class="help">${t('result.note')}</p>
        <div class="row">
          <button id="next" class="primary">${t('btn.next')}</button>
          <button id="again">${t('btn.again')}</button>
          <button id="menu">${t('btn.menu')}</button>
        </div>
      </div>
    </div>
    <footer>${t('footer.note')}</footer>`;
    bindHeader();
    root.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((b) =>
      b.addEventListener('click', () => {
        setDifficulty(b.dataset.tier as Difficulty);
        render();
      }),
    );

    const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
    let shown: LevelJson = effectiveLevel(level, plan);
    const buildRenderers = (): Renderer[] => sim.worlds.map((w, i) => createRenderer($<HTMLCanvasElement>('map' + i), w.level));
    let renderers: Renderer[] = buildRenderers();
    const drawAll = (alpha: number) => sim.worlds.forEach((w, i) => renderers[i].draw(w, alpha));
    const resizeAll = () => renderers.forEach((r) => r.resize());
    const chart = $<HTMLCanvasElement>('chart');
    const phaseName = (i: number) => t(phasesOf(level, plan)[i].name);

    function updateUi(): void {
      const m = sim.metrics();
      for (const id of controlIds) {
        const out = root.querySelector<HTMLOutputElement>('#o_' + id);
        if (out) out.textContent = unitText(id, plan[id as keyof Settings] as number);
      }
      $('kTime').textContent = `${Math.floor(m.time)} / ${level.duration} s`;
      $('kDelay').textContent = `${fmtNumber(level.peds || level.scoring ? m.score : m.meanDelay)} s`;
      const put = (id: string, text: string) => {
        const el = root.querySelector<HTMLElement>('#' + id);
        if (el) el.textContent = text;
      };
      put('kLos', m.los);
      const los = root.querySelector<HTMLElement>('#kLos');
      if (los) los.dataset.los = m.los;
      put('kQueue', `${m.maxQueue} ${t('kpi.queueUnit')}`);
      put('kStops', String(m.stops));
      put('kBus', `${fmtNumber(m.busDelay)} s`);
      put('kAmb', `${fmtNumber(m.ambDelay)} s`);
      put('kPed', `${fmtNumber(m.pedDelay)} s`);
      put('kPedRisk', String(world.stats.pedRisk));
      put('kFlow', `${fmtNumber(m.throughputPerHour, 0)} ${t('kpi.flowUnit')}`);
      $('kServed').textContent = `${m.crossed} / ${m.generated}`;
      $('kRisk').textContent = String(m.conflicts);
      $('riskBox').classList.toggle('bad', m.conflicts > 0);
      $<HTMLButtonElement>('play').textContent =
        finished ? t('btn.play') : playing ? t('btn.pause') : sim.ticks > 0 ? t('btn.resume') : t('btn.play');
      $('status').textContent = finished ? t('status.done') : playing ? t('status.running') : t('status.paused');
      const sig = world.intersection.signals;
      const pedChip = level.peds ? (() => { const open = level.phases.length > 0 && Object.values(world.pedWindow).some((w) => w.open); return `<span class="chip ${open ? 'green' : 'red'}"><i></i>${t(open ? 'ped.walk' : 'ped.wait')}</span>`; })() : '';
      const nodeChips = level.network ? sim.worlds.map((w, i) => { const sg = w.intersection.signals.E; return `<span class="chip ${sg}"><i></i>${t('node.n', { n: i + 1 })}: ${t('phase.ew')} ${t('signal.' + sg)}</span>`; }).join('') : '';
      $('signals').innerHTML = level.network ? nodeChips : world.level.ring ? `<span class="chip green"><i></i>${t('ring.chip')}</span>` : pedChip + phasesOf(world.level, plan)
        .map((p, i) => (p.kind === 'ped' ? '' : { p, i }))
        .filter((x): x is { p: ReturnType<typeof phasesOf>[number]; i: number } => x !== '')
        .map(({ p, i }) => {
          const sg = sig[p.groups[0]];
          return `<span class="chip ${sg}"><i></i>${phaseName(i)}: ${t('signal.' + sg)}</span>`;
        })
        .join('');
      updateActuated();
      const cl = root.querySelector<HTMLElement>('#costLine');
      if (cl) {
        const cost = planCost(level, plan);
        cl.textContent = t('budget.line', { cost, budget: level.budget as number }) + (cost > (level.budget as number) ? ` ${t('budget.over')}` : '');
        cl.classList.toggle('bad', cost > (level.budget as number));
      }
      const sigKey = Object.values(sig).join();
      if (playing && sigKey !== lastSig) sound.tick();
      lastSig = sigKey;
      if (m.conflicts > lastRisk) sound.horn();
      lastRisk = m.conflicts;
      const b = getBest(level.id, difficulty);
      $('bestLine').textContent = b ? t('result.best', { n: b.stars, delay: fmtNumber(b.delay) }) : '';
      drawChart(chart, history, level.duration, thr[0]);
    }

    function updateActuated(): void {
      const card = root.querySelector<HTMLElement>('#actCard');
      if (!card) return;
      const s = world.settings;
      const st = world.intersection.state;
      const on = s.mode === 1;
      card.classList.toggle('off', !on);
      if (!on) {
        $('actState').textContent = t('act.fixed');
        return;
      }
      const zone = DETECTOR_ZONE[s.detector === 0 ? 0 : 1];
      const active = level.phases[st.phase];
      const other = level.phases[1 - st.phase];
      const callOther = zoneOccupied(world, other, zone);
      let text: string;
      if (st.sub === 1) text = t('act.state.yellow');
      else if (st.sub === 2) text = t('act.state.allred');
      else if (st.timer < s.minGreen) text = t('act.state.min', { s: fmtNumber(s.minGreen - st.timer, 0) });
      else if (!callOther) text = t('act.state.hold');
      else if (st.timer >= s.maxGreen) text = t('act.state.max');
      else text = t('act.state.ext', { g: fmtNumber(st.gap), e: fmtNumber(s.extension, 0) });
      $('actState').textContent = `${t('act.active', { phase: phaseName(st.phase) })}. ${text}`;
      const g = st.sub === 0 ? st.timer : 0;
      const bar = (id: string, v: number, max: number) => ((root.querySelector<HTMLElement>('#' + id)!.style.width = `${Math.min(100, (v / max) * 100)}%`));
      const scale = s.maxGreen * 1.15;
      bar('mGreen', g, scale);
      bar('mGap', st.sub === 0 ? st.gap : 0, s.extension * 1.6);
      const at = (id: string, pct: number, label: string) => {
        const el = root.querySelector<HTMLElement>('#' + id)!;
        el.style.left = `${pct}%`;
        el.textContent = label;
      };
      at('mk_min', (s.minGreen / scale) * 100, `${t('act.min')} ${fmtNumber(s.minGreen, 0)}`);
      at('mk_max', (s.maxGreen / scale) * 100, `${t('act.max')} ${fmtNumber(s.maxGreen, 0)}`);
      at('mk_ext', (s.extension / (s.extension * 1.6)) * 100, `${fmtNumber(s.extension, 0)} s`);
      $('mGreenT').textContent = `${fmtNumber(g)} s`;
      $('mGapT').textContent = `${fmtNumber(st.sub === 0 ? st.gap : 0)} s`;
      $('callA').textContent = `${t('act.call', { phase: phaseName(1 - st.phase) })}: ${callOther ? t('act.callYes') : t('act.callNo')}`;
      $('callB').textContent = `${t('act.call', { phase: phaseName(st.phase) })}: ${zoneOccupied(world, active, zone) ? t('act.callYes') : t('act.callNo')}`;
    }

    const scoreNow = () => {
      const m = sim.metrics();
      return level.peds || level.scoring ? m.score : m.meanDelay;
    };

    function stepOnce(): void {
      sim.step();
      if (sim.ticks % 50 === 0) history.push([sim.time, scoreNow()]);
      if (sim.time >= level.duration) finish();
    }

    function finish(): void {
      if (finished) return;
      finished = true;
      playing = false;
      history.push([sim.time, scoreNow()]);
      const ev = evaluate(level, plan, level.seeds, difficulty);
      const stars = starsFor(thr, ev.meanDelay, ev.conflicts, ev.overBudget);
      const best = saveBest(level.id, difficulty, { stars, delay: ev.meanDelay });
      const key = pickExplain(level.explain, {
        ...(plan as unknown as Record<string, number>),
        stars, served: ev.served, delay: ev.meanDelay, conflicts: ev.conflicts,
      });
      sound.stars(stars);
      const reaction = ev.conflicts > 0 ? 'reaction.unsafe' : ev.overBudget ? 'reaction.budget' : `reaction.${stars}`;
      $('resReaction').textContent = t(reaction);
      $('resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      $('resStars').setAttribute('aria-label', t('result.stars', { n: stars }));
      $('resSummary').textContent = t('result.summary', { runs: ev.runs.length, delay: fmtNumber(ev.meanDelay), los: ev.los });
      $('resReport').innerHTML = difficulty === 'hobbie' ? '' : difficulty === 'entusiasta' ? scenariosHtml(ev) : reportHtml(level, plan, ev, difficulty, controlIds);
      root.querySelector('#printReport')?.addEventListener('click', () => window.print());
      const cmp = level.explainer
        ? t('result.compare', { fixed: fmtNumber(evaluate(level, { ...plan, mode: 0 }).meanDelay), act: fmtNumber(evaluate(level, { ...plan, mode: 1 }).meanDelay) })
        : '';
      $('resCompare').textContent = cmp;
      $('resRisk').textContent = ev.conflicts > 0 ? t('result.risk', { n: ev.conflicts }) : '';
      $('resExplain').textContent = t(key);
      $('resBest').textContent = t('result.best', { n: best.stars, delay: fmtNumber(best.delay) });
      const next = CAMPAIGN[CAMPAIGN.indexOf(level) + 1];
      const canNext = stars >= 1 && !!next;
      $<HTMLButtonElement>('next').hidden = !canNext;
      $('result').hidden = false;
      $<HTMLButtonElement>(canNext ? 'next' : 'again').focus();
      updateUi();
    }

    function reset(): void {
      lastRisk = 0;
      sim = createSimulation(level, level.seeds[0], plan);
      world = sim.worlds[0];
      // Si el control cambia la forma del cruce (semáforo o glorieta), el dibujo se rehace.
      if (world.level !== shown) {
        shown = world.level;
        renderers = buildRenderers();
        resizeAll();
      }
      history = [[0, 0]];
      playing = false;
      finished = false;
      acc = 0;
      $('result').hidden = true;
      drawAll(0);
      updateUi();
    }

    function frame(now: number): void {
      if (!alive) return;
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
      drawAll(playing ? Math.min(acc / DT, 1) : 1);
      raf = requestAnimationFrame(frame);
    }

    root.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) =>
      inp.addEventListener('input', () => {
        (plan as unknown as Record<string, number>)[inp.id.slice(2)] = Number(inp.value);
        reset();
      }),
    );
    root.querySelectorAll<HTMLButtonElement>('[data-ctl]').forEach((b) =>
      b.addEventListener('click', () => {
        (plan as unknown as Record<string, number>)[b.dataset.ctl!] = Number(b.dataset.val);
        root.querySelectorAll<HTMLButtonElement>(`[data-ctl="${b.dataset.ctl}"]`).forEach((o) =>
          o.setAttribute('aria-pressed', String(o === b)),
        );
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
    $('next').addEventListener('click', () => go({ name: 'level', id: CAMPAIGN[CAMPAIGN.indexOf(level) + 1].id }));
    $('printAgain')?.addEventListener('click', () => window.print());
    $('menu').addEventListener('click', () => go({ name: 'menu' }));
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
      resizeAll();
      updateUi();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !$('result').hidden) $('again').click();
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('keydown', onKey);

    resizeAll();
    updateUi();
    raf = requestAnimationFrame(frame);

    // Utilidades para probar en el navegador: ?auto=N arranca a ×N; ?t=S adelanta S segundos simulados.
    const skip = Number(params.get('t')) || 0;
    for (let i = 0; i < skip / DT && !finished; i++) stepOnce();
    if (skip) {
      drawAll(1);
      updateUi();
    }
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

  render();
}
