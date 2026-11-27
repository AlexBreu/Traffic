import { APPROACHES, DETECTOR_ZONE, zoneOccupied, type Approach, type Signal, type Vehicle, type World } from '../sim';

/** Radio de mundo visible alrededor del cruce (m). */
const VIEW = 80;
/** Dirección de avance de cada rama en pantalla (y hacia abajo). */
const DIR: Record<Approach, [number, number]> = { N: [0, 1], E: [-1, 0], S: [0, -1], W: [1, 0] };
/** Lado derecho de la marcha (se conduce por la derecha). */
const RIGHT: Record<Approach, [number, number]> = { N: [-1, 0], E: [0, -1], S: [1, 0], W: [0, 1] };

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

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx = canvas.getContext('2d')!;
  let bg: HTMLCanvasElement | null = null;
  let px = 1; // píxeles de lienzo por metro
  let size = 720;
  const road = 8; // ancho de calzada (m): dos carriles de 4 m
  const BOX_HALF = 6; // la caja del cruce (12 m) incluye los pasos peatonales
  const laneOff = road / 4;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const css = canvas.clientWidth || 720;
    size = Math.round(css * dpr);
    canvas.width = size;
    canvas.height = size;
    px = size / (2 * VIEW);
    bg = renderBackground();
  }

  const c = () => size / 2;

  function renderBackground(): HTMLCanvasElement {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d')!;
    const m = (v: number) => v * px;
    const half = road / 2;
    // Manzanas
    g.fillStyle = '#cfe8b8';
    g.fillRect(0, 0, size, size);
    const blocks: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    let seed = 1;
    for (const [sx, sy] of blocks) {
      const x0 = c() + (sx > 0 ? m(half + 5) : -m(VIEW));
      const y0 = c() + (sy > 0 ? m(half + 5) : -m(VIEW));
      const w = m(VIEW - half - 5);
      // acera
      g.fillStyle = '#e9e2d2';
      g.fillRect(x0, y0, w, w);
      const park = (sx === -1 && sy === 1) || (sx === 1 && sy === -1);
      if (park) {
        g.fillStyle = '#9fd18a';
        g.fillRect(x0 + m(3), y0 + m(3), w - m(6), w - m(6));
        for (let i = 0; i < 26; i++) {
          const tx = x0 + m(8) + hash(seed++) * (w - m(16));
          const ty = y0 + m(8) + hash(seed++) * (w - m(16));
          const r = m(3 + hash(seed++) * 3);
          g.fillStyle = 'rgba(0,0,0,.12)';
          g.beginPath(); g.arc(tx + r * 0.25, ty + r * 0.3, r, 0, 7); g.fill();
          g.fillStyle = hash(seed++) > 0.5 ? '#3b9b55' : '#53ad5f';
          g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill();
        }
      } else {
        const cols = ['#f4a261', '#e9c46a', '#8ecae6', '#cdb4db', '#f28482', '#b5d99c'];
        const n = 3;
        const cell = (w - m(8)) / n;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            if (hash(seed++) < 0.15) continue;
            const bx = x0 + m(4) + i * cell + m(1.5);
            const by = y0 + m(4) + j * cell + m(1.5);
            g.fillStyle = 'rgba(0,0,0,.14)';
            g.fillRect(bx + m(1.5), by + m(1.5), cell - m(3), cell - m(3));
            g.fillStyle = cols[Math.floor(hash(seed++) * cols.length)];
            g.fillRect(bx, by, cell - m(3), cell - m(3));
            g.fillStyle = 'rgba(255,255,255,.35)';
            g.fillRect(bx + m(2), by + m(2), cell - m(7), m(1.2));
          }
        }
      }
    }
    // Calzadas
    g.fillStyle = '#3d4350';
    g.fillRect(c() - m(half), 0, m(road), size);
    g.fillRect(0, c() - m(half), size, m(road));
    // Marcas centrales (doble línea amarilla) fuera de la caja
    g.strokeStyle = '#f2c230';
    g.lineWidth = Math.max(1, m(0.35));
    for (const o of [-0.35, 0.35]) {
      g.beginPath();
      g.moveTo(c() + m(o), 0); g.lineTo(c() + m(o), c() - m(half));
      g.moveTo(c() + m(o), c() + m(half)); g.lineTo(c() + m(o), size);
      g.moveTo(0, c() + m(o)); g.lineTo(c() - m(half), c() + m(o));
      g.moveTo(c() + m(half), c() + m(o)); g.lineTo(size, c() + m(o));
      g.stroke();
    }
    // Pasos peatonales (dentro de la caja) y líneas de alto
    g.fillStyle = '#f5f5f5';
    for (let k = -half + 0.4; k < half - 0.9; k += 1.4) {
      const a = c() + m(k);
      g.fillRect(a, c() - m(BOX_HALF - 0.2), m(0.7), m(BOX_HALF - half - 0.5));
      g.fillRect(a, c() + m(half + 0.3), m(0.7), m(BOX_HALF - half - 0.5));
      g.fillRect(c() - m(BOX_HALF - 0.2), a, m(BOX_HALF - half - 0.5), m(0.7));
      g.fillRect(c() + m(half + 0.3), a, m(BOX_HALF - half - 0.5), m(0.7));
    }
    g.fillStyle = '#ffffff';
    const sl = m(0.5);
    g.fillRect(c() - m(half), c() - m(BOX_HALF + 0.5), m(half), sl); // N
    g.fillRect(c(), c() + m(BOX_HALF), m(half), sl); // S
    g.fillRect(c() + m(BOX_HALF), c() - m(half), sl, m(half)); // E
    g.fillRect(c() - m(BOX_HALF + 0.5), c(), sl, m(half)); // W
    return off;
  }

  /** Posición en pantalla del centro de un vehículo. */
  function place(a: Approach, front: number, len: number): [number, number, number] {
    const d = DIR[a], r = RIGHT[a];
    const along = -BOX_HALF + front - len / 2;
    const x = c() + (d[0] * along + r[0] * laneOff) * px;
    const y = c() + (d[1] * along + r[1] * laneOff) * px;
    return [x, y, Math.atan2(d[1], d[0])];
  }

  function drawVehicle(v: Vehicle, alpha: number, g: CanvasRenderingContext2D) {
    const x = v.px + (v.x - v.px) * alpha;
    const [sx, sy, ang] = place(v.approach, x, v.len);
    if (Math.abs(sx - c()) > c() + 30 || Math.abs(sy - c()) > c() + 30) return;
    const L = v.len * px, W = 2.4 * px;
    g.save();
    g.translate(sx, sy);
    g.rotate(ang);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.beginPath(); g.roundRect(-L / 2 + px * 0.3, -W / 2 + px * 0.4, L, W, W * 0.3); g.fill();
    g.fillStyle = CAR_COLORS[v.id % CAR_COLORS.length];
    g.beginPath(); g.roundRect(-L / 2, -W / 2, L, W, W * 0.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillRect(L * 0.1, -W * 0.38, L * 0.2, W * 0.76); // parabrisas
    if (v.v < 0.5) {
      g.fillStyle = '#ff6b6b'; // luces de freno
      g.fillRect(-L / 2, -W * 0.4, px * 0.4, W * 0.25);
      g.fillRect(-L / 2, W * 0.15, px * 0.4, W * 0.25);
    }
    g.restore();
  }

  function drawSignalHead(a: Approach, s: Signal, g: CanvasRenderingContext2D) {
    const d = DIR[a], r = RIGHT[a];
    // Poste a la derecha de la rama, justo antes de la línea de alto.
    const along = -BOX_HALF - 2.5;
    const lateral = road / 2 + 1.8;
    const x = c() + (d[0] * along + r[0] * lateral) * px;
    const y = c() + (d[1] * along + r[1] * lateral) * px;
    const w = 2.6 * px, h = 6.6 * px;
    g.save();
    g.translate(x, y);
    g.fillStyle = '#12161f';
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w * 0.4); g.fill();
    const order: Signal[] = ['red', 'yellow', 'green'];
    order.forEach((k, i) => {
      const cy = (i - 1) * h * 0.3;
      g.beginPath();
      g.arc(0, cy, w * 0.34, 0, 7);
      g.fillStyle = k === s ? SIGNAL_COLOR[k] : '#3a4152';
      if (k === s) { g.shadowColor = SIGNAL_COLOR[k]; g.shadowBlur = px * 4; }
      g.fill();
      g.shadowBlur = 0;
    });
    g.restore();
  }

  /** Zona de detección (lazo o cámara) de las ramas, visible con el control actuado. */
  function drawDetectors(world: World) {
    const zone = DETECTOR_ZONE[world.settings.detector === 0 ? 0 : 1];
    for (const a of APPROACHES) {
      const d = DIR[a], r = RIGHT[a];
      const along = -BOX_HALF - zone / 2;
      const x = c() + (d[0] * along + r[0] * laneOff) * px;
      const y = c() + (d[1] * along + r[1] * laneOff) * px;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(d[1], d[0]));
      ctx.fillStyle = zoneOccupied(world, [a], zone) ? 'rgba(47,179,68,.55)' : 'rgba(90,169,255,.28)';
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1;
      ctx.fillRect(-zone * px / 2, -1.7 * px, zone * px, 3.4 * px);
      ctx.strokeRect(-zone * px / 2, -1.7 * px, zone * px, 3.4 * px);
      ctx.restore();
    }
  }

  function draw(world: World, alpha: number) {
    if (!bg) resize();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(bg!, 0, 0);
    if (world.settings.mode === 1) drawDetectors(world);
    for (const a of APPROACHES) for (const v of world.lanes[a]) drawVehicle(v, alpha, ctx);
    for (const a of APPROACHES) drawSignalHead(a, world.intersection.signals[a], ctx);
  }

  return { draw, resize };
}
