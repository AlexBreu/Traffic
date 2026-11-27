import { geometryOf, LEGS, type Leg, type Move } from './geometry';
import { fixedGreens } from './controllers/fixed';
import { phasesOf, groupOfVehicle } from './phases';
import { createWorld } from './world';
import { DEFAULT_SETTINGS, type LevelJson, type Settings } from './types';

/** Supuestos del método de Webster (los mismos que se muestran en el informe). */
export const WEBSTER = {
  /** Flujo de saturación por carril (veh/h/carril): valor por defecto del SPEC. */
  saturation: 1800,
  /** Tiempo perdido por arranque en cada fase (s) y extensión efectiva del amarillo (s). */
  startupLost: 2,
  yellowExtension: 2,
};

export interface WebsterPhase {
  name: string;
  /** Razón de flujo crítica de la fase: y = q / s del carril más cargado. */
  y: number;
  /** Verde que le daría Webster, y el que tiene el plan del jugador. */
  gWebster: number;
  gPlan: number;
  /** Grado de saturación con el plan del jugador: x = y·C / g. */
  x: number;
}

export interface WebsterResult {
  /** Suma de razones críticas. */
  Y: number;
  /** Tiempo perdido total por ciclo (s). */
  L: number;
  /** Ciclo óptimo de Webster: C0 = (1,5·L + 5) / (1 − Y). Infinity si Y ≥ 1 (el cruce no tiene capacidad). */
  C0: number;
  /** Ciclo del plan del jugador. */
  cycle: number;
  phases: WebsterPhase[];
}

/** Flujo (veh/h) que usa cada carril, repartiendo cada movimiento entre los carriles que lo admiten. */
export function laneFlows(level: LevelJson, scale = 1): Record<string, Record<Move, number>> {
  const geo = geometryOf(level);
  const out: Record<string, Record<Move, number>> = {};
  for (const id of geo.laneIds) out[id] = { L: 0, T: 0, R: 0 };
  for (const leg of geo.legs) {
    // Demanda media del nivel (si tiene periodos, el promedio ponderado por duración).
    let q = level.demand[leg];
    if (level.periods) {
      let prev = 0;
      let acc = 0;
      for (const p of level.periods) {
        const end = Math.min(p.until, level.duration);
        acc += p.demand[leg] * (end - prev);
        prev = end;
      }
      q = acc / level.duration;
    }
    q *= scale;
    const tr = level.turns?.[leg] ?? { L: 0, T: 1, R: 0 };
    for (const m of ['L', 'T', 'R'] as Move[]) {
      const lanes = geo.lanesOfLeg[leg].filter((id) => geo.paths[id + m]);
      for (const id of lanes) out[id][m] += (q * tr[m]) / lanes.length;
    }
  }
  return out;
}

/** Webster para el plan del jugador. Solo describe bien a los planes de tiempo fijo. */
export function websterFor(level: LevelJson, settings: Partial<Settings> = {}, scale = 1): WebsterResult {
  const s: Settings = { ...DEFAULT_SETTINGS, ...level.defaults, ...settings };
  const phases = phasesOf(level, s);
  const flows = laneFlows(level, scale);
  const world = createWorld(level, 1, s);
  const geo = geometryOf(level);
  // Razón crítica de cada fase: el carril más cargado entre los grupos que la atienden.
  const ys = phases.map((ph) => {
    let y = 0;
    for (const id of geo.laneIds) {
      let q = 0;
      for (const m of ['L', 'T', 'R'] as Move[]) {
        const fake = { move: m, approach: geo.laneLeg[id] } as Parameters<typeof groupOfVehicle>[1];
        if (ph.groups.includes(groupOfVehicle(world, fake))) q += flows[id][m];
      }
      y = Math.max(y, q / WEBSTER.saturation);
    }
    return y;
  });
  const Y = ys.reduce((a, b) => a + b, 0);
  const L = phases.length * (s.yellow + s.allRed + WEBSTER.startupLost - WEBSTER.yellowExtension);
  const C0 = Y < 1 ? (1.5 * L + 5) / (1 - Y) : Infinity;
  const plan = fixedGreens(world, 0);
  const cycle = s.cycle;
  return {
    Y,
    L,
    C0,
    cycle,
    phases: phases.map((ph, i) => ({
      name: ph.name,
      y: ys[i],
      gWebster: Y < 1 && Y > 0 ? (C0 - L) * (ys[i] / Y) : NaN,
      gPlan: plan[i],
      x: ys[i] * cycle / Math.max(plan[i], 0.1),
    })),
  };
}

void LEGS;
export type { Leg };
