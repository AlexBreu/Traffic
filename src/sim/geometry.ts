import type { LevelJson } from './types';

/**
 * Geometría pura del cruce: carriles, trayectorias de cada movimiento y tabla de conflictos.
 * Sin DOM: la usan la simulación y el render. Unidades en metros; x a la derecha, y hacia abajo.
 */
export type Leg = 'N' | 'E' | 'S' | 'W';
export type Move = 'L' | 'T' | 'R';
/** Un carril cuya lista de movimientos incluye B es el carril de autobús (exclusivo si `settings.busLane` = 1). */
export const isBusLane = (moves: string): boolean => moves.includes('B');
export const LEGS: readonly Leg[] = ['N', 'E', 'S', 'W'];
export const MOVES: readonly Move[] = ['L', 'T', 'R'];
export const OPPOSITE: Record<Leg, Leg> = { N: 'S', S: 'N', E: 'W', W: 'E' };

/** Dirección de avance de los vehículos que llegan por cada rama (hacia el centro). */
export const DIR: Record<Leg, [number, number]> = { N: [0, 1], E: [-1, 0], S: [0, -1], W: [1, 0] };
/** Lado derecho de la marcha (se conduce por la derecha). */
export const rightOf = (d: [number, number]): [number, number] => [-d[1], d[0]];

const ORDER: Record<Leg, number> = { N: 0, E: 1, S: 2, W: 3 };
/** Rama de salida: de frente cruza al otro lado; derecha e izquierda según el sentido de la marcha. */
export function exitLeg(leg: Leg, move: Move): Leg {
  const add = move === 'T' ? 2 : move === 'R' ? 3 : 1;
  return LEGS[(ORDER[leg] + add) % 4];
}

export interface Path {
  key: string;
  leg: Leg;
  lane: string;
  move: Move;
  /** Rama por la que sale. */
  exit: Leg;
  /** Longitud del tramo dentro de la caja (m), desde la línea de alto hasta el borde de salida. */
  length: number;
  p0: [number, number];
  p2: [number, number];
  /** Dirección de llegada y de salida. */
  d: [number, number];
  h: [number, number];
  /** Muestras del tramo curvo (vacío si es recto) y su longitud acumulada. */
  pts: [number, number][];
  cum: number[];
}

export interface Conflict {
  /** Primer punto del recorrido propio (m desde la línea de alto) que comparte con la otra trayectoria. */
  sA: number;
  /** Primer y último punto de la otra trayectoria dentro de la zona de conflicto. */
  sB: number;
  eB: number;
}

export interface Geometry {
  legs: Leg[];
  laneWidth: number;
  /** Mitad de la caja: distancia del centro a la línea de alto. */
  half: number;
  laneIds: string[];
  /** Movimientos permitidos en cada carril. */
  laneMoves: Record<string, string>;
  laneLeg: Record<string, Leg>;
  lanesOfLeg: Record<Leg, string[]>;
  paths: Record<string, Path>;
  /** conflicts[a][b]: la trayectoria a cruza o se une con la b. */
  conflicts: Record<string, Record<string, Conflict>>;
}

const CONFLICT_DIST = 2.2;
const cache = new WeakMap<LevelJson, Geometry>();

export function legsOf(level: LevelJson): Leg[] {
  return (level.legs ?? LEGS) as Leg[];
}

export function layoutOf(level: LevelJson, leg: Leg): string[] {
  return level.layout?.[leg] ?? ['LTR'];
}

/** Carril i de una rama, contado desde el eje de la calle hacia la derecha. */
export const laneId = (leg: Leg, i: number): string => `${leg}${i}`;

export function geometryOf(level: LevelJson): Geometry {
  const hit = cache.get(level);
  if (hit) return hit;
  const g = buildGeometry(level);
  cache.set(level, g);
  return g;
}

function buildGeometry(level: LevelJson): Geometry {
  const legs = legsOf(level);
  const W = level.geometry.laneWidth ?? 4;
  const half = level.geometry.box / 2;
  const laneIds: string[] = [];
  const laneMoves: Record<string, string> = {};
  const laneLeg: Record<string, Leg> = {};
  const lanesOfLeg = { N: [], E: [], S: [], W: [] } as Record<Leg, string[]>;
  for (const leg of legs) {
    layoutOf(level, leg).forEach((moves, i) => {
      const id = laneId(leg, i);
      laneIds.push(id);
      laneMoves[id] = moves;
      laneLeg[id] = leg;
      lanesOfLeg[leg].push(id);
    });
  }
  const paths: Record<string, Path> = {};
  for (const leg of legs) {
    const k = layoutOf(level, leg).length;
    layoutOf(level, leg).forEach((moves, i) => {
      for (const move of moves.replace(/B/g, '').split('') as Move[]) {
        const ex = exitLeg(leg, move);
        if (!legs.includes(ex)) continue;
        const kEx = layoutOf(level, ex).length;
        const j = move === 'L' ? 0 : move === 'R' ? kEx - 1 : Math.min(i, kEx - 1);
        const id = laneId(leg, i);
        paths[id + move] = level.ring
          ? makeRingPath(leg, id, move, ex, (i + 0.5) * W, (j + 0.5) * W, half, level.ring.r)
          : makePath(leg, id, move, ex, (i + 0.5) * W, (j + 0.5) * W, half);
        void k;
      }
    });
  }
  const conflicts: Record<string, Record<string, Conflict>> = {};
  const keys = Object.keys(paths);
  for (const a of keys) {
    conflicts[a] = {};
    for (const b of keys) {
      if (a === b || paths[a].lane === paths[b].lane) continue;
      const c = findConflict(paths[a], paths[b]);
      if (c) conflicts[a][b] = c;
    }
  }
  return { legs, laneWidth: W, half, laneIds, laneMoves, laneLeg, lanesOfLeg, paths, conflicts };
}

function makePath(leg: Leg, lane: string, move: Move, ex: Leg, oIn: number, oOut: number, half: number): Path {
  const d = DIR[leg];
  const r = rightOf(d);
  const h: [number, number] = [-DIR[ex][0], -DIR[ex][1]];
  const rh = rightOf(h);
  const p0: [number, number] = [-d[0] * half + r[0] * oIn, -d[1] * half + r[1] * oIn];
  const p2: [number, number] = [h[0] * half + rh[0] * oOut, h[1] * half + rh[1] * oOut];
  if (move === 'T') {
    const length = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]);
    return { key: lane + move, leg, lane, move, exit: ex, length, p0, p2, d, h, pts: [], cum: [] };
  }
  // Curva cuadrática: el punto de control es la intersección de la línea de entrada y la de salida.
  const dot = (p2[0] - p0[0]) * d[0] + (p2[1] - p0[1]) * d[1];
  const p1: [number, number] = [p0[0] + d[0] * dot, p0[1] + d[1] * dot];
  const N = 40;
  const pts: [number, number][] = [];
  const cum: number[] = [0];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    if (i > 0) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { key: lane + move, leg, lane, move, exit: ex, length: cum[N], p0, p2, d, h, pts, cum };
}

/**
 * Trayectoria por una glorieta: recta hasta el anillo, arco en sentido contrario a las manecillas del
 * reloj (se conduce por la derecha) hasta la salida deseada, y recta hasta el borde de la caja.
 */
function makeRingPath(leg: Leg, lane: string, move: Move, ex: Leg, oIn: number, oOut: number, half: number, R: number): Path {
  const d = DIR[leg];
  const r = rightOf(d);
  const h: [number, number] = [-DIR[ex][0], -DIR[ex][1]];
  const rh = rightOf(h);
  const p0: [number, number] = [-d[0] * half + r[0] * oIn, -d[1] * half + r[1] * oIn];
  const p2: [number, number] = [h[0] * half + rh[0] * oOut, h[1] * half + rh[1] * oOut];
  const a = -Math.sqrt(R * R - oIn * oIn);
  const E: [number, number] = [r[0] * oIn + d[0] * a, r[1] * oIn + d[1] * a];
  const t = Math.sqrt(R * R - oOut * oOut);
  const X: [number, number] = [rh[0] * oOut + h[0] * t, rh[1] * oOut + h[1] * t];
  const thE = Math.atan2(E[1], E[0]);
  const thX = Math.atan2(X[1], X[0]);
  // En coordenadas de pantalla (y hacia abajo) el sentido antihorario visual es el de ángulo decreciente.
  let sweep = thE - thX;
  while (sweep <= 0.05) sweep += 2 * Math.PI;
  while (sweep > 2 * Math.PI) sweep -= 2 * Math.PI;
  const pts: [number, number][] = [p0, E];
  const N = Math.max(8, Math.ceil(sweep * 12));
  for (let i = 1; i < N; i++) {
    const th = thE - (sweep * i) / N;
    pts.push([R * Math.cos(th), R * Math.sin(th)]);
  }
  pts.push(X, p2);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { key: lane + move, leg, lane, move, exit: ex, length: cum[cum.length - 1], p0, p2, d, h, pts, cum };
}

/** Posición y rumbo (radianes) a la distancia s de la línea de alto, sobre toda la trayectoria. */
export function pointAt(p: Path, s: number): { x: number; y: number; angle: number } {
  if (s <= 0) return { x: p.p0[0] + p.d[0] * s, y: p.p0[1] + p.d[1] * s, angle: Math.atan2(p.d[1], p.d[0]) };
  if (s >= p.length) {
    const e = s - p.length;
    return { x: p.p2[0] + p.h[0] * e, y: p.p2[1] + p.h[1] * e, angle: Math.atan2(p.h[1], p.h[0]) };
  }
  if (p.pts.length === 0) {
    const f = s / p.length;
    return { x: p.p0[0] + (p.p2[0] - p.p0[0]) * f, y: p.p0[1] + (p.p2[1] - p.p0[1]) * f, angle: Math.atan2(p.d[1], p.d[0]) };
  }
  let i = 1;
  while (i < p.cum.length - 1 && p.cum[i] < s) i++;
  const f = (s - p.cum[i - 1]) / (p.cum[i] - p.cum[i - 1]);
  const [ax, ay] = p.pts[i - 1];
  const [bx, by] = p.pts[i];
  return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, angle: Math.atan2(by - ay, bx - ax) };
}

function samples(p: Path): { s: number; x: number; y: number }[] {
  const out: { s: number; x: number; y: number }[] = [];
  for (let s = 0; s <= p.length + 1e-9; s += 0.5) {
    const q = pointAt(p, s);
    out.push({ s, x: q.x, y: q.y });
  }
  return out;
}

function findConflict(a: Path, b: Path): Conflict | null {
  const A = samples(a);
  const B = samples(b);
  let sA = Infinity;
  let sB = Infinity;
  let eB = -Infinity;
  for (const pa of A) {
    for (const pb of B) {
      if (Math.hypot(pa.x - pb.x, pa.y - pb.y) < CONFLICT_DIST) {
        sA = Math.min(sA, pa.s);
        sB = Math.min(sB, pb.s);
        eB = Math.max(eB, pb.s);
      }
    }
  }
  return sA === Infinity ? null : { sA, sB, eB };
}
