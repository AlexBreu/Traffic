import {
  DETECTOR_ZONE, DIR, geometryOf, groupsOf, phasesOf, pointAt, rightOf, zoneOccupied,
  type Leg, type LevelJson, type Signal, type Vehicle, type World,
} from '../sim';

const CAR_COLORS = ['#d9480f', '#1c7ed6', '#f08c00', '#7048e8', '#0b7285', '#c2255c', '#2f9e44', '#495057'];
const SIGNAL_COLOR: Record<Signal, string> = { green: '#2fb344', yellow: '#fcc419', red: '#e03131' };

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export interface Renderer {
  draw(world: World, alpha: number): void;
  resize(): void;
}

/** Dibuja el cruce a partir de la geometría pura de sim/ (carriles, trayectorias y grupos semafóricos). */
export function createRenderer(canvas: HTMLCanvasElement, level: LevelJson): Renderer {
  const ctx = canvas.getContext('2d')!;
  const geo = geometryOf(level);
  const W = geo.laneWidth;
  const H = geo.half;
  /** Radio de mundo visible alrededor del cruce (m). */
  const VIEW = 74 + H;
  const kOf = (leg: Leg) => geo.lanesOfLeg[leg].length;
  const halfV = Math.max(kOf('N'), kOf('S'), 1) * W; // semianchura de la calle N-S
  const halfH = Math.max(kOf('E'), kOf('W'), 1) * W; // semianchura de la calle E-O
  let bg: HTMLCanvasElement | null = null;
  let px = 1;
  let size = 720;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.round((canvas.clientWidth || 720) * dpr);
    canvas.width = size;
    canvas.height = size;
    px = size / (2 * VIEW);
    bg = renderBackground();
  }

  const c = () => size / 2;
  /** Punto del mundo (m desde el centro) a lienzo. */
  const sx = (x: number) => c() + x * px;
  const sy = (y: number) => c() + y * px;

  /** Rectángulo en coordenadas de una rama: along desde el centro hacia afuera, lat a la derecha de la entrada. */
  function legRect(g: CanvasRenderingContext2D, leg: Leg, a0: number, a1: number, l0: number, l1: number) {
    const d = DIR[leg];
    const r = rightOf(d);
    // along crece hacia afuera: posición = -d*along + r*lat
    const pts = [[a0, l0], [a1, l0], [a1, l1], [a0, l1]].map(([al, la]) => [sx(-d[0] * al + r[0] * la), sy(-d[1] * al + r[1] * la)]);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }

  function arrowGlyph(g: CanvasRenderingContext2D, x: number, y: number, angle: number, moves: string) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = Math.max(1.2, 0.35 * px);
    const L = 2.2 * px;
    const head = (tx: number, ty: number, ang: number) => {
      g.save();
      g.translate(tx, ty);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-0.8 * px, 0.9 * px);
      g.lineTo(0.8 * px, 0.9 * px);
      g.closePath();
      g.fill();
      g.restore();
    };
    // Sistema local: +x avanza hacia el cruce; "arriba" de la pantalla local es la izquierda del conductor.
    g.beginPath();
    g.moveTo(-L, 0);
    g.lineTo(moves.includes('T') ? L * 0.6 : 0, 0);
    g.stroke();
    if (moves.includes('T')) head(L * 0.6, 0, Math.PI / 2);
    if (moves.includes('L')) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(L * 0.5, -L * 0.7);
      g.stroke();
      head(L * 0.5, -L * 0.7, Math.PI / 2 - 0.9);
    }
    if (moves.includes('R')) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(L * 0.5, L * 0.7);
      g.stroke();
      head(L * 0.5, L * 0.7, Math.PI / 2 + 0.9);
    }
    g.restore();
  }

  function renderBackground(): HTMLCanvasElement {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d')!;
    const m = (v: number) => v * px;
    g.fillStyle = '#cfe8b8';
    g.fillRect(0, 0, size, size);
    // Manzanas en los cuatro cuadrantes.
    let seed = 1;
    for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      // Sin rama arriba o abajo (cruce en T), los dos cuadrantes de ese lado forman una sola manzana.
      const merged = (qy < 0 && !geo.legs.includes('N')) || (qy > 0 && !geo.legs.includes('S'));
      if (merged && qx > 0) continue;
      const x0 = merged ? c() - m(VIEW) : c() + (qx > 0 ? m(halfV + 5) : -m(VIEW));
      const y0 = c() + (qy > 0 ? m(halfH + 5) : -m(VIEW));
      const wx = merged ? m(2 * VIEW) : m(VIEW - halfV - 5);
      const wy = m(VIEW - halfH - 5);
      g.fillStyle = '#e9e2d2';
      g.fillRect(x0, y0, wx, wy);
      const park = !merged && qx * qy === -1;
      if (park) {
        g.fillStyle = '#9fd18a';
        g.fillRect(x0 + m(3), y0 + m(3), wx - m(6), wy - m(6));
        for (let i = 0; i < 26; i++) {
          const tx = x0 + m(8) + hash(seed++) * (wx - m(16));
          const ty = y0 + m(8) + hash(seed++) * (wy - m(16));
          const r = m(3 + hash(seed++) * 3);
          g.fillStyle = 'rgba(0,0,0,.12)';
          g.beginPath(); g.arc(tx + r * 0.25, ty + r * 0.3, r, 0, 7); g.fill();
          g.fillStyle = hash(seed++) > 0.5 ? '#3b9b55' : '#53ad5f';
          g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill();
        }
      } else {
        const cols = ['#f4a261', '#e9c46a', '#8ecae6', '#cdb4db', '#f28482', '#b5d99c'];
        const nx = merged ? 6 : 3;
        const ny = 3;
        const cw = (wx - m(8)) / nx;
        const ch = (wy - m(8)) / ny;
        for (let i = 0; i < nx; i++) {
          for (let j = 0; j < ny; j++) {
            if (hash(seed++) < 0.15) continue;
            const bx = x0 + m(4) + i * cw + m(1.5);
            const by = y0 + m(4) + j * ch + m(1.5);
            g.fillStyle = 'rgba(0,0,0,.14)';
            g.fillRect(bx + m(1.5), by + m(1.5), cw - m(3), ch - m(3));
            g.fillStyle = cols[Math.floor(hash(seed++) * cols.length)];
            g.fillRect(bx, by, cw - m(3), ch - m(3));
            g.fillStyle = 'rgba(255,255,255,.35)';
            g.fillRect(bx + m(2), by + m(2), cw - m(7), m(1.2));
          }
        }
      }
    }
    // Calzadas: cada rama de su semianchura (carriles × ancho), más la caja del cruce.
    g.fillStyle = '#3d4350';
    for (const leg of geo.legs) legRect(g, leg, 0, VIEW + 5, -kOf(leg) * W, kOf(leg) * W);
    if (!level.ring) g.fillRect(sx(-halfV), sy(-halfH), m(2 * halfV), m(2 * halfH));
    for (const leg of geo.legs) {
      // Doble línea amarilla en el eje y rayas de carril.
      g.fillStyle = '#f2c230';
      legRect(g, leg, H, VIEW + 5, -0.5, -0.1);
      legRect(g, leg, H, VIEW + 5, 0.1, 0.5);
      g.fillStyle = 'rgba(255,255,255,.75)';
      for (const side of [1, -1]) {
        for (let i = 1; i < kOf(leg); i++) {
          for (let a = H + 2; a < VIEW + 5; a += 6) legRect(g, leg, a, a + 3, side * i * W - 0.1, side * i * W + 0.1);
        }
      }
      // Paso peatonal (dentro de la caja) y línea de alto de cada carril; las flechas pintadas.
      g.fillStyle = '#f5f5f5';
      const k = kOf(leg);
      for (let l = -k * W + 0.4; l < k * W - 0.9; l += 1.4) legRect(g, leg, H - 2.0, H - 0.4, l, l + 0.7);
      geo.lanesOfLeg[leg].forEach((id, i) => {
        g.fillStyle = '#ffffff';
        legRect(g, leg, H, H + 0.5, i * W + 0.15, (i + 1) * W - 0.15);
        const d = DIR[leg];
        const r = rightOf(d);
        const along = H + 9;
        const lat = (i + 0.5) * W;
        // Sin vueltas en el nivel, el carril compartido solo muestra la flecha de frente.
        if (!level.ring) arrowGlyph(g, sx(-d[0] * along + r[0] * lat), sy(-d[1] * along + r[1] * lat), Math.atan2(d[1], d[0]), level.turns ? geo.laneMoves[id] : 'T');
      });
    }
    if (level.ring) {
      // Anillo de circulación e isla central con césped, árboles y un borde blanco.
      const { r, w, island } = level.ring;
      g.fillStyle = '#3d4350';
      g.beginPath(); g.arc(c(), c(), m(r + w / 2), 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = Math.max(1, m(0.3));
      g.beginPath(); g.arc(c(), c(), m(r + w / 2 - 0.3), 0, 7); g.stroke();
      g.fillStyle = '#e9e2d2';
      g.beginPath(); g.arc(c(), c(), m(island + 1), 0, 7); g.fill();
      g.fillStyle = '#7cc47f';
      g.beginPath(); g.arc(c(), c(), m(island), 0, 7); g.fill();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283;
        const rr = m(island * 0.55);
        g.fillStyle = i % 2 ? '#3b9b55' : '#53ad5f';
        g.beginPath(); g.arc(c() + Math.cos(a) * rr, c() + Math.sin(a) * rr, m(2.6), 0, 7); g.fill();
      }
    }
    return off;
  }

  function drawVehicle(w: World, v: Vehicle, alpha: number) {
    const path = w.geo.paths[v.lane + v.move];
    const front = v.px + (v.x - v.px) * alpha;
    const p = pointAt(path, front - v.len / 2);
    const X = sx(p.x);
    const Y = sy(p.y);
    if (Math.abs(X - c()) > c() + 30 || Math.abs(Y - c()) > c() + 30) return;
    const L = v.len * px;
    const Wd = (v.kind === 'bus' ? 2.8 : 2.4) * px;
    ctx.save();
    ctx.translate(X, Y);
    ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.roundRect(-L / 2 + px * 0.3, -Wd / 2 + px * 0.4, L, Wd, Wd * 0.3); ctx.fill();
    ctx.fillStyle = v.kind === 'bus' ? '#f08c00' : v.kind === 'amb' ? '#ffffff' : CAR_COLORS[v.id % CAR_COLORS.length];
    ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd * 0.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(L * 0.1, -Wd * 0.38, L * 0.2, Wd * 0.76);
    if (v.kind === 'bus') {
      ctx.fillStyle = 'rgba(40,60,90,.55)';
      for (let i = -2; i <= 1; i++) ctx.fillRect(L * (0.05 * i) - L * 0.12, -Wd * 0.36, L * 0.12, Wd * 0.72);
    } else if (v.kind === 'amb') {
      ctx.fillStyle = '#e03131';
      ctx.fillRect(-L * 0.45, -Wd * 0.12, L * 0.5, Wd * 0.24);
      ctx.fillRect(-L * 0.2, -Wd * 0.4, L * 0.12, Wd * 0.8);
      // Luz de emergencia que parpadea según el reloj de la simulación.
      ctx.fillStyle = Math.floor(w.time * 4) % 2 === 0 ? '#ff2b2b' : '#2b6bff';
      ctx.beginPath(); ctx.arc(L * 0.05, 0, Wd * 0.22, 0, 7); ctx.fill();
    }
    if (v.v < 0.5) {
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-L / 2, -Wd * 0.4, px * 0.4, Wd * 0.25);
      ctx.fillRect(-L / 2, Wd * 0.15, px * 0.4, Wd * 0.25);
    }
    ctx.restore();
  }

  /** Cabeza semafórica de un grupo: tres luces para una rama, una flecha para la flecha izquierda. */
  function drawHead(leg: Leg, group: string, s: Signal) {
    const d = DIR[leg];
    const r = rightOf(d);
    const arrow = group.length === 2;
    const along = -H - 2.5;
    const lateral = arrow ? -2.2 : kOf(leg) * W + 1.8;
    const x = sx(d[0] * along + r[0] * lateral);
    const y = sy(d[1] * along + r[1] * lateral);
    const w = 2.6 * px;
    const h = (arrow ? 2.8 : 6.6) * px;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#12161f';
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.4); ctx.fill();
    if (arrow) {
      ctx.fillStyle = SIGNAL_COLOR[s];
      ctx.shadowColor = SIGNAL_COLOR[s];
      ctx.shadowBlur = px * 3;
      // Flecha a la izquierda del conductor (la dirección local "arriba" tras rotar con su rumbo).
      ctx.rotate(Math.atan2(d[1], d[0]));
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.38);
      ctx.lineTo(-w * 0.28, -w * 0.05);
      ctx.lineTo(w * 0.28, -w * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-w * 0.1, -w * 0.05, w * 0.2, w * 0.4);
    } else {
      const order: Signal[] = ['red', 'yellow', 'green'];
      order.forEach((k, i) => {
        const cy = (i - 1) * h * 0.3;
        ctx.beginPath();
        ctx.arc(0, cy, w * 0.34, 0, 7);
        ctx.fillStyle = k === s ? SIGNAL_COLOR[k] : '#3a4152';
        if (k === s) {
          ctx.shadowColor = SIGNAL_COLOR[k];
          ctx.shadowBlur = px * 4;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    }
    ctx.restore();
  }

  /** Zona de detección (lazo o cámara) de cada carril, visible con el control actuado. */
  function drawDetectors(world: World) {
    const zone = DETECTOR_ZONE[world.settings.detector === 0 ? 0 : 1];
    for (const id of geo.laneIds) {
      const leg = geo.laneLeg[id];
      const i = Number(id.slice(1));
      const d = DIR[leg];
      const r = rightOf(d);
      const along = -H - zone / 2;
      const lat = (i + 0.5) * W;
      ctx.save();
      ctx.translate(sx(d[0] * along + r[0] * lat), sy(d[1] * along + r[1] * lat));
      ctx.rotate(Math.atan2(d[1], d[0]));
      ctx.fillStyle = zoneOccupied(world, [leg], zone) ? 'rgba(47,179,68,.55)' : 'rgba(90,169,255,.28)';
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1;
      ctx.fillRect((-zone * px) / 2, -(W - 0.6) * px / 2, zone * px, (W - 0.6) * px);
      ctx.strokeRect((-zone * px) / 2, -(W - 0.6) * px / 2, zone * px, (W - 0.6) * px);
      ctx.restore();
    }
  }

  /** Peatones esperando en las esquinas y cruzando por el paso de cada rama. */
  function drawPeds(world: World) {
    ctx.save();
    for (const leg of geo.legs) {
      const st = world.peds[leg];
      const d = DIR[leg];
      const r = rightOf(d);
      const half = kOf(leg) * W;
      const along = H - 1.2;
      const at = (lat: number) => [sx(-d[0] * along + r[0] * lat), sy(-d[1] * along + r[1] * lat)] as const;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 1;
      const dot = (x: number, y: number) => {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, 0.55 * px), 0, 7);
        ctx.fill();
        ctx.stroke();
      };
      st.waiting.slice(0, 10).forEach((_p, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const [x, y] = at(side * (half + 1.3 + Math.floor(i / 2) * 0.8));
        dot(x, y);
      });
      st.crossing.forEach((c, i) => {
        const f = Math.min(1, Math.max(0, (world.time - c.start) / (c.end - c.start)));
        const [x, y] = at(-half + f * 2 * half + ((i % 3) - 1) * 0.0);
        dot(x + ((i % 3) - 1) * px * 0.8, y + ((i % 3) - 1) * px * 0.8);
      });
    }
    ctx.restore();
  }

  /** Carril de autobús pintado cuando es exclusivo. */
  function drawBusLanes(world: World) {
    if (world.settings.busLane !== 1) return;
    ctx.fillStyle = 'rgba(214,63,63,.55)';
    for (const id of geo.laneIds) {
      if (!geo.laneMoves[id].includes('B')) continue;
      const leg = geo.laneLeg[id];
      const i = Number(id.slice(1));
      const d = DIR[leg];
      const r = rightOf(d);
      const a0 = H;
      const a1 = VIEW + 5;
      const l0 = i * W + 0.15;
      const l1 = (i + 1) * W - 0.15;
      const pts = [[a0, l0], [a1, l0], [a1, l1], [a0, l1]].map(([al, la]) => [sx(-d[0] * al + r[0] * la), sy(-d[1] * al + r[1] * la)]);
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    }
  }

  function draw(world: World, alpha: number) {
    if (!bg) resize();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(bg!, 0, 0);
    drawBusLanes(world);
    if (world.settings.mode === 1) drawDetectors(world);
    for (const id of geo.laneIds) for (const v of world.lanes[id]) drawVehicle(world, v, alpha);
    if (level.peds) drawPeds(world);
    const active = new Set(phasesOf(level, world.settings).flatMap((p) => p.groups));
    if (!level.ring) for (const group of groupsOf(level)) {
      // Una flecha izquierda solo se dibuja si ese eje la tiene protegida.
      if (group.length === 2 && !active.has(group)) continue;
      drawHead(group[0] as Leg, group, world.intersection.signals[group]);
    }
  }

  return { draw, resize };
}
