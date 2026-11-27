import { exponential } from './rng';
import { createFixedTime } from './controllers/fixed';
import { createActuated } from './controllers/actuated';
import { phaseIndex } from './phases';
import {
  APPROACHES,
  type LevelJson,
  type Approach,
  type Metrics,
  type Settings,
  DEFAULT_SETTINGS,
  type Vehicle,
  type World,
} from './types';

/** Paso fijo de simulación (s). El tiempo se cuenta en pasos enteros. */
export const DT = 0.1;

/** Parámetros del modelo de seguimiento (IDM). */
export const CAR = {
  v0: 13.9, // velocidad libre, ~50 km/h
  a: 1.8, // aceleración máxima (m/s²)
  b: 2.5, // desaceleración cómoda (m/s²)
  T: 1.3, // intervalo de seguimiento deseado (s)
  s0: 2, // hueco mínimo (m)
  len: 4.5,
  /** Desaceleración que un conductor acepta para frenar ante el amarillo: 3,05 m/s² (10 ft/s², criterio de ITE). */
  bStop: 3.05,
  /** Tiempo de percepción-reacción ante el amarillo (s). Con él, el amarillo de ITE para 50 km/h sale ≈ 3,3 s. */
  tReact: 1,
  /** Hueco mínimo libre en la entrada para insertar un vehículo (m). */
  entryGap: 8,
};

export function createWorld(level: LevelJson, seed: number, settings?: Partial<Settings>): World {
  const s: Settings = { ...DEFAULT_SETTINGS, ...level.defaults, ...settings };
  const world: World = {
    level,
    settings: s,
    seed,
    rng: { s: seed >>> 0 },
    ticks: 0,
    time: 0,
    nextId: 1,
    nextArrival: { N: 0, E: 0, S: 0, W: 0 },
    pending: { N: [], E: [], S: [], W: [] },
    lanes: { N: [], E: [], S: [], W: [] },
    intersection: {
      id: 'main',
      signals: { N: 'red', E: 'red', S: 'red', W: 'red' },
      controller: s.mode === 1 ? createActuated() : createFixedTime(),
      state: { phase: 0, sub: 0, timer: 0, gap: 0 },
    },
    stats: { generated: 0, crossed: 0, exited: 0, sumDelayCrossed: 0, stops: 0, maxQueue: 0, conflicts: 0 },
    inConflict: false,
  };
  for (const a of APPROACHES) world.nextArrival[a] = nextArrival(world, a, 0);
  world.intersection.signals = world.intersection.controller.decide(world, world.intersection, DT);
  return world;
}

/**
 * Próxima llegada de Poisson desde `from`. Con demanda por periodos se vuelve a sortear en cada
 * frontera (la exponencial no tiene memoria), y sin periodos consume el RNG igual que antes.
 */
function nextArrival(world: World, a: Approach, from: number): number {
  const periods = world.level.periods;
  if (!periods) return from + exponential(world.rng, world.level.demand[a]);
  let t = from;
  for (;;) {
    let i = periods.findIndex((p) => t < p.until);
    const last = i < 0 || i === periods.length - 1;
    if (i < 0) i = periods.length - 1;
    const dt = exponential(world.rng, periods[i].demand[a]);
    if (last || t + dt < periods[i].until) return t + dt;
    t = periods[i].until;
  }
}

function idm(v: number, dv: number, gap: number): number {
  const sStar = CAR.s0 + Math.max(0, v * CAR.T + (v * dv) / (2 * Math.sqrt(CAR.a * CAR.b)));
  const g = Math.max(gap, 0.1);
  return CAR.a * (1 - Math.pow(v / CAR.v0, 4) - (sStar / g) * (sStar / g));
}

export function step(world: World, dt: number = DT): void {
  if (dt !== DT) throw new Error('step: el paso fijo es DT; la velocidad ×N solo repite pasos');
  const { level, stats } = world;
  const t = world.time;

  // 1. Llegadas (Poisson con semilla) a una cola de espera de ingreso.
  for (const a of APPROACHES) {
    while (world.nextArrival[a] <= t) {
      world.pending[a].push(world.nextArrival[a]);
      stats.generated++;
      world.nextArrival[a] = nextArrival(world, a, world.nextArrival[a]);
    }
  }

  // 2. Controlador: el mismo contrato para cualquier tipo de control.
  const inter = world.intersection;
  inter.signals = inter.controller.decide(world, inter, dt);

  // 3. Dinámica de vehículos (IDM + línea de alto como obstáculo).
  const { approach: L, box, exit } = level.geometry;
  for (const a of APPROACHES) {
    const lane = world.lanes[a];
    const sig = inter.signals[a];
    const acc: number[] = new Array(lane.length);
    for (let i = 0; i < lane.length; i++) {
      const veh = lane[i];
      if (sig === 'green') veh.decision = 'none';
      else if (!veh.crossed && veh.decision === 'none') {
        const canStop = -veh.x >= veh.v * CAR.tReact + (veh.v * veh.v) / (2 * CAR.bStop);
        veh.decision = canStop ? 'stop' : 'go';
      }
      let a_i = CAR.a * (1 - Math.pow(veh.v / CAR.v0, 4));
      const lead = i > 0 ? lane[i - 1] : undefined;
      if (lead) a_i = Math.min(a_i, idm(veh.v, veh.v - lead.v, lead.x - lead.len - veh.x));
      if (!veh.crossed && veh.decision === 'stop') a_i = Math.min(a_i, idm(veh.v, veh.v, -veh.x));
      acc[i] = a_i;
    }
    for (let i = 0; i < lane.length; i++) {
      const veh = lane[i];
      veh.px = veh.x;
      veh.v = Math.max(0, veh.v + acc[i] * dt);
      veh.x += veh.v * dt;
      if (!veh.crossed && veh.x >= 0) {
        veh.crossed = true;
        stats.crossed++;
        // Cruzar la línea con el semáforo en rojo es un evento de riesgo, igual que un conflicto en la caja.
        if (sig === 'red') stats.conflicts++;
        stats.sumDelayCrossed += t + dt - veh.tGen - L / CAR.v0;
      }
      // Una parada por vehículo: cuenta a quien tuvo que detenerse antes de la línea.
      if (!veh.stopped && veh.v < 0.3 && !veh.crossed) {
        veh.stopped = true;
        stats.stops++;
      }
    }
    // Salida del mapa.
    while (lane.length && lane[0].x - lane[0].len > box + exit) {
      lane.shift();
      stats.exited++;
    }
  }

  // 3b. Conflictos: vehículos de fases distintas coincidiendo dentro de la caja.
  const phasesIn = new Set<number>();
  for (const v of inBox(world)) phasesIn.add(phaseIndex(level, v.approach));
  const mixed = phasesIn.size > 1;
  if (mixed && !world.inConflict) stats.conflicts++;
  world.inConflict = mixed;

  // 4. Ingreso de vehículos pendientes si hay hueco en la entrada.
  for (const a of APPROACHES) {
    const lane = world.lanes[a];
    const q = world.pending[a];
    while (q.length) {
      const last = lane.length ? lane[lane.length - 1] : undefined;
      const rear = last ? last.x - last.len : Infinity;
      if (rear < -L + CAR.entryGap + CAR.len) break;
      const v: Vehicle = {
        id: world.nextId++,
        approach: a,
        x: -L,
        px: -L,
        v: last ? Math.min(CAR.v0, last.v) : CAR.v0,
        len: CAR.len,
        tGen: q.shift() as number,
        decision: 'none',
        crossed: false,
        stopped: false,
      };
      lane.push(v);
    }
  }

  // 5. Cola máxima: la mayor de las cuatro ramas (vehículos detenidos + en espera de ingreso).
  for (const a of APPROACHES) {
    let qa = world.pending[a].length;
    for (const veh of world.lanes[a]) if (!veh.crossed && veh.v < 1) qa++;
    if (qa > stats.maxQueue) stats.maxQueue = qa;
  }

  world.ticks++;
  world.time = world.ticks * DT;
}

export function losFromDelay(d: number): Metrics['los'] {
  if (d <= 10) return 'A';
  if (d <= 20) return 'B';
  if (d <= 35) return 'C';
  if (d <= 55) return 'D';
  if (d <= 80) return 'E';
  return 'F';
}

export function getMetrics(world: World): Metrics {
  const { stats, level } = world;
  const L = level.geometry.approach;
  let sum = stats.sumDelayCrossed;
  let n = stats.crossed;
  let queueNow = 0;
  for (const a of APPROACHES) {
    for (const g of world.pending[a]) {
      sum += world.time - g;
      n++;
      queueNow++;
    }
    for (const veh of world.lanes[a]) {
      if (veh.crossed) continue;
      sum += world.time - veh.tGen - (veh.x + L) / CAR.v0;
      n++;
      if (veh.v < 1) queueNow++;
    }
  }
  const meanDelay = n > 0 ? sum / n : 0;
  return {
    time: world.time,
    meanDelay,
    maxQueue: stats.maxQueue,
    queueNow,
    stops: stats.stops,
    conflicts: stats.conflicts,
    crossed: stats.crossed,
    generated: stats.generated,
    los: losFromDelay(meanDelay),
    throughputPerHour: world.time > 0 ? (stats.crossed / world.time) * 3600 : 0,
  };
}

export function runFor(world: World, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) step(world);
}

/** Vehículos dentro del cruce (entre la línea de alto y el fin de la caja). */
export function inBox(world: World): Vehicle[] {
  const out: Vehicle[] = [];
  const box = world.level.geometry.box;
  for (const a of APPROACHES) {
    for (const v of world.lanes[a]) if (v.x > 0 && v.x - v.len < box) out.push(v);
  }
  return out;
}
