import type { LineBus, LineSim } from '../sim';

/**
 * Diagrama de una línea de transporte: el circuito se dibuja como una ruta de ida (arriba, de izquierda
 * a derecha) y vuelta (abajo), de modo que el punto x y el punto L − x quedan uno frente al otro, que es
 * el supuesto geométrico del retorno corto en `sim/line.ts`.
 */
export interface LineRenderer {
  draw(sim: LineSim): void;
  resize(): void;
}

/** Textos que se dibujan dentro del lienzo (vienen de i18n). */
export interface LineLabels {
  clock: (h: number, m: number) => string;
  headway: (min: number, s: number) => string;
  stranded: (n: number) => string;
  broken: string;
  out: string;
  back: string;
}

const BUS_COLORS = ['#d9480f', '#1c7ed6', '#f08c00', '#7048e8', '#0b7285', '#c2255c', '#2f9e44', '#5c677d', '#a61e4d', '#364fc7', '#087f5b', '#e67700', '#862e9c'];
const ROAD = '#3d4350';

export function createLineRenderer(canvas: HTMLCanvasElement, labels: LineLabels): LineRenderer {
  const ctx = canvas.getContext('2d')!;
  let w = 640;
  let h = 400;
  let k = 1;
  let R = 100;
  let S = 300;
  let cx = 320;
  let cy = 200;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth || 640;
    h = canvas.clientHeight || Math.round(w * 0.62);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    k = Math.max(0.8, Math.min(1.35, w / 620));
    const padY = 50 * k;
    const padX = 44 * k;
    R = Math.max(40, (h - 2 * padY) / 2);
    S = Math.max(20, w - 2 * padX - 2 * R);
    cx = w / 2;
    cy = h / 2;
  }

  /** Punto del circuito (fracción 0 a 1 de la vuelta): posición, ángulo de avance y normal hacia afuera. */
  function at(f: number): { x: number; y: number; a: number; nx: number; ny: number } {
    const P = 2 * S + 2 * Math.PI * R;
    let u = (((f % 1) + 1) % 1) * P;
    const arc = (ccx: number, a0: number, len: number) => {
      const ang = a0 + len / R;
      return { x: ccx + R * Math.cos(ang), y: cy + R * Math.sin(ang), a: ang + Math.PI / 2, nx: Math.cos(ang), ny: Math.sin(ang) };
    };
    const q = (Math.PI * R) / 2;
    if (u < q) return arc(cx - S / 2, Math.PI, u);
    u -= q;
    if (u < S) return { x: cx - S / 2 + u, y: cy - R, a: 0, nx: 0, ny: -1 };
    u -= S;
    if (u < 2 * q) return arc(cx + S / 2, -Math.PI / 2, u);
    u -= 2 * q;
    if (u < S) return { x: cx + S / 2 - u, y: cy + R, a: Math.PI, nx: 0, ny: 1 };
    u -= S;
    return arc(cx - S / 2, Math.PI / 2, u);
  }

  function track(g: CanvasRenderingContext2D) {
    g.beginPath();
    g.moveTo(cx - S / 2, cy - R);
    g.lineTo(cx + S / 2, cy - R);
    g.arc(cx + S / 2, cy, R, -Math.PI / 2, Math.PI / 2);
    g.lineTo(cx - S / 2, cy + R);
    g.arc(cx - S / 2, cy, R, Math.PI / 2, (3 * Math.PI) / 2);
    g.closePath();
  }

  function roundRect(x: number, y: number, ww: number, hh: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + ww, y, x + ww, y + hh, r);
    ctx.arcTo(x + ww, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + ww, y, r);
    ctx.closePath();
  }

  function drawBackground(sim: LineSim) {
    const roadW = 15 * k;
    ctx.fillStyle = '#cfe8b8';
    ctx.fillRect(0, 0, w, h);
    // Manzana central (banqueta) donde va el reloj.
    track(ctx);
    ctx.fillStyle = '#e9e2d2';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ROAD;
    ctx.lineWidth = roadW;
    track(ctx);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = Math.max(1, 1.2 * k);
    ctx.setLineDash([7 * k, 9 * k]);
    track(ctx);
    ctx.stroke();
    ctx.setLineDash([]);
    // Sentido de circulación.
    ctx.fillStyle = '#5a6172';
    ctx.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (S > 120 * k) {
      ctx.fillText(`${labels.out} →`, cx, cy - R + roadW / 2 + 11 * k);
      ctx.fillText(`← ${labels.back}`, cx, cy + R - roadW / 2 - 11 * k);
    }
    // Reloj y intervalo programado.
    const t = Math.floor(sim.time);
    ctx.fillStyle = '#1b2233';
    ctx.font = `700 ${Math.round(20 * k)}px system-ui, sans-serif`;
    ctx.fillText(labels.clock(Math.floor(t / 3600), Math.floor((t % 3600) / 60)), cx, cy - 9 * k);
    ctx.font = `${Math.round(11.5 * k)}px system-ui, sans-serif`;
    ctx.fillStyle = '#4a5368';
    const H = Math.round(sim.cfg.headway);
    ctx.fillText(labels.headway(Math.floor(H / 60), H % 60), cx, cy + 12 * k);
  }

  function drawStops(sim: LineSim) {
    const { cfg, line } = sim;
    const roadW = 15 * k;
    cfg.stops.forEach((s, i) => {
      const p = at(s.x / cfg.length);
      const ox = p.x + p.nx * (roadW / 2 + 5 * k);
      const oy = p.y + p.ny * (roadW / 2 + 5 * k);
      // Parada: círculo blanco; parada de control (retención): rombo azul.
      const held = !!cfg.hold && !!s.control;
      ctx.lineWidth = 1.5 * k;
      if (held) {
        const r = 5.2 * k;
        ctx.beginPath();
        ctx.moveTo(ox, oy - r);
        ctx.lineTo(ox + r, oy);
        ctx.lineTo(ox, oy + r);
        ctx.lineTo(ox - r, oy);
        ctx.closePath();
        ctx.fillStyle = '#0b5cad';
        ctx.strokeStyle = '#ffffff';
      } else {
        ctx.beginPath();
        ctx.arc(ox, oy, 3.6 * k, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1b2233';
      }
      ctx.fill();
      ctx.stroke();
      // Pasajeros esperando: un punto por persona (hasta 10) y el número.
      const n = line.queues[i].length;
      if (n === 0) return;
      const tx = Math.cos(p.a);
      const ty = Math.sin(p.a);
      const step = 5.2 * k;
      const dots = Math.min(n, 10);
      // Cuanto más lleva esperando el primero de la fila, más rojo.
      const waited = sim.time - line.queues[i][0].t;
      ctx.fillStyle = waited > 2 * cfg.headway ? '#c92a2a' : waited > cfg.headway ? '#e8590c' : '#1b2233';
      for (let d = 0; d < dots; d++) {
        const col = (d % 5) - 2;
        const row = Math.floor(d / 5);
        const px = ox + p.nx * (10 * k + row * step) + tx * col * step;
        const py = oy + p.ny * (10 * k + row * step) + ty * col * step;
        ctx.beginPath();
        ctx.arc(px, py, 2 * k, 0, Math.PI * 2);
        ctx.fill();
      }
      const rows = Math.ceil(dots / 5);
      ctx.font = `700 ${Math.round(11 * k)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), ox + p.nx * (10 * k + rows * step + 7 * k), oy + p.ny * (10 * k + rows * step + 7 * k));
    });
  }

  /** ¿Está retenida? En parada de control, sin nada más que hacer y esperando su intervalo. */
  function isHeld(sim: LineSim, b: LineBus): boolean {
    const { cfg, line } = sim;
    if (b.state !== 'dwell' || !cfg.hold || !cfg.stops[b.stop].control) return false;
    const last = line.lastDeparture[b.stop];
    return last !== null && b.toAlight === 0 && b.busy <= 0 && sim.time < last + cfg.hold.headway;
  }

  function badge(x: number, y: number, color: string, kind: 'pause' | 'warn' | 'stop') {
    const r = 7.5 * k;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5 * k;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = kind === 'pause' ? '#1b2233' : '#ffffff';
    if (kind === 'pause') {
      ctx.fillRect(x - 3.2 * k, y - 3.6 * k, 2.2 * k, 7.2 * k);
      ctx.fillRect(x + 1 * k, y - 3.6 * k, 2.2 * k, 7.2 * k);
    } else if (kind === 'warn') {
      ctx.font = `800 ${Math.round(11 * k)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', x, y + 0.5 * k);
    } else {
      ctx.fillRect(x - 3.6 * k, y - 1.3 * k, 7.2 * k, 2.6 * k);
    }
  }

  /**
   * Posición dibujada de cada unidad (fracción de la vuelta). Un autobús mide en pantalla mucho más que a
   * escala, así que las unidades pegadas se encimarían: las de atrás se recorren hacia atrás lo justo
   * para que se vean en fila. Solo cambia el dibujo, no la simulación.
   */
  function displayFractions(sim: LineSim): Map<number, number> {
    const L = sim.cfg.length;
    const lane = sim.line.buses.filter((b) => b.state !== 'gone' && b.state !== 'turn').sort((a, b) => a.x - b.x);
    const out = new Map<number, number>();
    if (lane.length === 0) return out;
    const sep = (23 * k) / (2 * S + 2 * Math.PI * R);
    // Se empieza por la unidad con más espacio libre por delante y se recorre la fila hacia atrás.
    let lead = 0;
    let bestGap = -1;
    lane.forEach((b, i) => {
      const gap = (((lane[(i + 1) % lane.length].x - b.x) % L) + L) % L || L;
      if (gap > bestGap) {
        bestGap = gap;
        lead = i;
      }
    });
    let prev = lane[lead].x / L;
    out.set(lane[lead].id, prev);
    for (let n = 1; n < lane.length; n++) {
      const b = lane[(lead - n + lane.length) % lane.length];
      // Posición real medida hacia atrás desde la primera de la fila (puede ser negativa: es la misma vuelta).
      const real = lane[lead].x / L - ((((lane[lead].x - b.x) % L) + L) % L) / L;
      // Nunca se recorre más de media vuelta: si no caben, se enciman.
      const f = Math.max(Math.min(real, prev - sep), lane[lead].x / L - 1 + sep);
      out.set(b.id, f);
      prev = f;
    }
    return out;
  }

  function drawBus(sim: LineSim, b: LineBus, shown: Map<number, number>) {
    const { cfg } = sim;
    if (b.state === 'gone') return;
    let p = at(shown.get(b.id) ?? b.x / cfg.length);
    let px = p.x;
    let py = p.y;
    let ang = p.a;
    if (b.state === 'turn') {
      // Retorno corto: cruza de la ida a la vuelta frente al mismo punto.
      const q = at((cfg.length - b.x) / cfg.length);
      const total = cfg.incident?.shortTurn?.turnTime ?? 1;
      const f = Math.max(0, Math.min(1, 1 - b.busy / total));
      px = p.x + (q.x - p.x) * f;
      py = p.y + (q.y - p.y) * f;
      ang = Math.atan2(q.y - p.y, q.x - p.x);
      ctx.setLineDash([4 * k, 4 * k]);
      ctx.strokeStyle = '#0b5cad';
      ctx.lineWidth = 2 * k;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.setLineDash([]);
      p = { ...p, nx: 0, ny: 0 };
    }
    const len = 21 * k;
    const wid = 10.5 * k;
    const broken = b.state === 'broken';
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    roundRect(-len / 2 + 1.5, -wid / 2 + 2, len, wid, 3 * k);
    ctx.fill();
    ctx.fillStyle = broken ? '#868e96' : BUS_COLORS[b.id % BUS_COLORS.length];
    roundRect(-len / 2, -wid / 2, len, wid, 3 * k);
    ctx.fill();
    ctx.lineWidth = 1.4 * k;
    ctx.strokeStyle = broken ? '#c92a2a' : b.blocked ? '#ffd43b' : 'rgba(255,255,255,.9)';
    ctx.stroke();
    // Ocupación: barra blanca proporcional a los pasajeros a bordo.
    const load = Math.min(1, b.pax.length / cfg.capacity);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(-len / 2 + 2.5 * k, -1.6 * k, len - 5 * k, 3.2 * k);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-len / 2 + 2.5 * k, -1.6 * k, (len - 5 * k) * load, 3.2 * k);
    ctx.restore();
    // Indicadores hacia el interior del circuito (afuera van los pasajeros).
    const bx = px - p.nx * 17 * k;
    const by = py - p.ny * 17 * k;
    if (broken) badge(bx, by, '#c92a2a', 'warn');
    else if (isHeld(sim, b)) badge(bx, by, '#ffd43b', 'pause');
    else if (b.blocked) badge(bx, by, '#e8590c', 'stop');
  }

  function drawIncident(sim: LineSim) {
    const { cfg, line } = sim;
    const inc = cfg.incident;
    if (!inc || line.incident.bus === null) return;
    const p = at(inc.x / cfg.length);
    const n = line.pool.length;
    const blockedLane = !line.incident.cleared;
    const ix = p.x - p.nx * 34 * k;
    const iy = p.y - p.ny * 34 * k;
    if (blockedLane || n > 0) {
      const text = n > 0 ? labels.stranded(n) : labels.broken;
      ctx.font = `700 ${Math.round(11 * k)}px system-ui, sans-serif`;
      const tw = ctx.measureText(text).width + 12 * k;
      const lx = Math.max(4, Math.min(w - tw - 4, ix - tw / 2));
      ctx.fillStyle = '#c92a2a';
      roundRect(lx, iy - 9 * k, tw, 18 * k, 6 * k);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx + tw / 2, iy + 0.5 * k);
    }
  }

  function draw(sim: LineSim) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(sim);
    drawStops(sim);
    const shown = displayFractions(sim);
    for (const b of sim.line.buses) drawBus(sim, b, shown);
    drawIncident(sim);
  }

  resize();
  return { draw, resize };
}
