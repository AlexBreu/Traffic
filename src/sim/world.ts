import { exponential, nextRandom } from './rng';
import { isBusLane, pointAt } from './geometry';
import { createNone } from './controllers/none';
import { geometryOf, OPPOSITE, type Move, type Path } from './geometry';
import { createFixedTime } from './controllers/fixed';
import { createActuated } from './controllers/actuated';
import { effectiveLevel, groupOfVehicle, groupsOf } from './phases';
import {
  APPROACHES,
  type LevelJson,
  type Approach,
  type SignalCommands,
  type VehicleKind,
  type Metrics,
  type Settings,
  DEFAULT_SETTINGS,
  type Vehicle,
  type World,
} from './types';

/** Paso fijo de simulación (s). El tiempo se cuenta en pasos enteros. */
export const DT = 0.1;

/** Parámetros por tipo de vehículo. El coche usa los de `CAR`; `occ` son las personas por vehículo. */
export const KIND = {
  car: { len: 4.5, v0: 13.9, a: 1.8, occ: 1.4 },
  bus: { len: 12, v0: 12, a: 1.1, occ: 30 },
  amb: { len: 6, v0: 19, a: 2.5, occ: 1 },
} as const;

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
  /** Velocidad en la curva de una vuelta a la izquierda y a la derecha (m/s). */
  vLeft: 6,
  vRight: 4.5,
  /**
   * Hueco crítico base para girar a la izquierda (s): entre gapMin y gapMin + gapRange. Un conductor
   * acepta cruzar si el hueco supera el tiempo que necesita para despejar la zona de conflicto
   * más (hueco crítico − gapNeed): con hueco crítico ≥ gapNeed deja margen; con menos, se arriesga.
   */
  gapMin: 3.2,
  gapRange: 2.0,
  gapNeed: 2.7,
  /** Cuánto baja el hueco crítico por cada segundo de espera (impaciencia) y su mínimo (s). */
  impatience: 0.05,
  gapFloor: 1.4,
  /** Hueco crítico de referencia en una glorieta (s): menor que el de la izquierda porque se acepta con la corriente en movimiento. */
  ringNeed: 3.6,
  /** Velocidad máxima dentro de una glorieta (m/s). */
  vRing: 7,
  /** La decisión de ceder el paso se evalúa a esta distancia de la línea de alto (m). */
  yieldZone: 10,
};

export function createWorld(baseLevel: LevelJson, seed: number, settings?: Partial<Settings>): World {
  const s: Settings = { ...DEFAULT_SETTINGS, ...baseLevel.defaults, ...settings };
  // La forma alternativa (p. ej. glorieta) sustituye al nivel base cuando `settings.form` = 1.
  const level = effectiveLevel(baseLevel, s);
  const geo = geometryOf(level);
  const lanes: Record<string, Vehicle[]> = {};
  const pending: Record<string, { t: number; move: Move; kind: VehicleKind }[]> = {};
  for (const id of geo.laneIds) {
    lanes[id] = [];
    pending[id] = [];
  }
  const world: World = {
    level,
    settings: s,
    seed,
    rng: { s: seed >>> 0 },
    moveRng: { s: (seed ^ 0x9e3779b9) >>> 0 },
    gapRng: { s: (seed ^ 0x85ebca6b) >>> 0 },
    geo,
    ticks: 0,
    time: 0,
    nextId: 1,
    nextArrival: { N: 0, E: 0, S: 0, W: 0 },
    pending,
    specialRng: { s: (seed ^ 0x165667b1) >>> 0 },
    nextSpecial: [],
    specialIdx: [],
    lanes,
    pairs: new Set<string>(),
    fed: { N: false, E: false, S: false, W: false },
    exits: [],
    pedRng: { s: (seed ^ 0x27d4eb2d) >>> 0 },
    nextPed: { N: Infinity, E: Infinity, S: Infinity, W: Infinity },
    peds: {
      N: { waiting: [], crossing: [] },
      E: { waiting: [], crossing: [] },
      S: { waiting: [], crossing: [] },
      W: { waiting: [], crossing: [] },
    },
    pedWindow: {
      N: { open: false, safeUntil: 0 },
      E: { open: false, safeUntil: 0 },
      S: { open: false, safeUntil: 0 },
      W: { open: false, safeUntil: 0 },
    },
    intersection: {
      id: 'main',
      signals: {},
      controller: level.ring ? createNone() : s.mode === 1 ? createActuated() : createFixedTime(),
      state: { phase: 0, sub: 0, timer: 0, gap: 0, shift: s.nodeOffset, extUsed: 0, cutUsed: 0, cycleIdx: 0 },
    },
    stats: { generated: 0, crossed: 0, exited: 0, sumDelayCrossed: 0, stops: 0, maxQueue: 0, conflicts: 0, pedCrossed: 0, sumPedDelay: 0, pedRisk: 0, kinds: {} },
  };
  for (const g of groupsOf(level)) world.intersection.signals[g] = 'red';
  for (const a of APPROACHES) world.nextArrival[a] = nextArrival(world, a, 0);
  (level.special ?? []).forEach((sp, i) => {
    world.specialIdx[i] = 0;
    world.nextSpecial[i] = sp.at ? (sp.at[0] ?? Infinity) : exponential(world.specialRng, (sp.perHour ?? 0) * s.demandScale);
  });
  if (level.peds) for (const a of APPROACHES) world.nextPed[a] = nextPedTime(world, a, 0);
  world.intersection.signals = world.intersection.controller.decide(world, world.intersection, DT);
  return world;
}

/**
 * Próxima llegada de Poisson desde `from`. Con demanda por periodos se vuelve a sortear en cada
 * frontera (la exponencial no tiene memoria), y sin periodos consume el RNG igual que antes.
 */
function nextArrival(world: World, a: Approach, from: number): number {
  const periods = world.level.periods;
  const k = world.settings.demandScale;
  if (!periods) return from + exponential(world.rng, world.level.demand[a] * k);
  let t = from;
  for (;;) {
    let i = periods.findIndex((p) => t < p.until);
    const last = i < 0 || i === periods.length - 1;
    if (i < 0) i = periods.length - 1;
    const dt = exponential(world.rng, periods[i].demand[a] * k);
    if (last || t + dt < periods[i].until) return t + dt;
    t = periods[i].until;
  }
}

/** Próxima llegada de un peatón a un cruce: como las de los vehículos, con demanda por periodos si la hay. */
function nextPedTime(world: World, leg: Approach, from: number): number {
  const peds = world.level.peds!;
  const k = world.settings.demandScale;
  if (!peds.periods) return from + exponential(world.pedRng, (peds.demand[leg] ?? 0) * k);
  let t = from;
  for (;;) {
    let i = peds.periods.findIndex((p) => t < p.until);
    const last = i < 0 || i === peds.periods.length - 1;
    if (i < 0) i = peds.periods.length - 1;
    const dt = exponential(world.pedRng, (peds.periods[i].demand[leg] ?? 0) * k);
    if (last || t + dt < peds.periods[i].until) return t + dt;
    t = peds.periods[i].until;
  }
}

/** Tiempo (s) que tarda un peatón en cruzar la calzada de una rama (1,2 m/s). */
export function pedCrossTime(world: World, leg: Approach): number {
  return (2 * world.geo.lanesOfLeg[leg].length * world.geo.laneWidth) / 1.2;
}

/** Peatones: llegan, esperan el «caminar», cruzan juntos y, si esperan demasiado, cruzan por su cuenta (riesgo). */
function stepPeds(world: World): void {
  const t = world.time;
  for (const leg of world.geo.legs) {
    const st = world.peds[leg];
    while (world.nextPed[leg] <= t) {
      st.waiting.push({ t: world.nextPed[leg], tol: 60 + 40 * nextRandom(world.pedRng) });
      world.nextPed[leg] = nextPedTime(world, leg, world.nextPed[leg]);
    }
    const cross = pedCrossTime(world, leg);
    const w = world.pedWindow[leg];
    const go = (pedW: { t: number }, risky: boolean) => {
      world.stats.sumPedDelay += t - pedW.t;
      world.stats.pedCrossed++;
      st.crossing.push({ start: t, end: t + cross });
      if (risky) {
        // Peatón impaciente: cruza con el semáforo en contra. Se penaliza su demora (45 s) y se cuenta aparte;
        // no deja el nivel en 0 estrellas porque depende de la tolerancia al azar de cada persona.
        world.stats.sumPedDelay += 45;
        world.stats.pedRisk++;
      }
    };
    if (w.open && t + cross <= w.safeUntil) {
      for (const p of st.waiting) go(p, false);
      st.waiting = [];
    } else {
      st.waiting = st.waiting.filter((p) => {
        if (t - p.t <= p.tol) return true;
        go(p, true); // cruza con el semáforo en contra: evento de riesgo
        return false;
      });
    }
    st.crossing = st.crossing.filter((c) => c.end > t);
  }
}

/** Llegada desde otro cruce (corredor): el vehículo aparece al inicio de la rama en el instante dado. */
export function injectArrival(world: World, leg: Approach, t: number, kind: VehicleKind = 'car'): void {
  const move = chooseMove(world, leg);
  const id = kind === 'car' ? chooseLane(world, leg, move) : chooseSpecialLane(world, leg, kind);
  if (id) world.pending[id].push({ t, move: kind === 'car' ? move : 'T', kind });
  world.stats.generated++;
}

/** Movimiento de un vehículo que llega por la rama a. Usa su propio RNG: no altera las llegadas. */
function chooseMove(world: World, a: Approach): Move {
  const tr = world.level.turns?.[a];
  if (!tr) return 'T';
  const u = nextRandom(world.moveRng);
  const m: Move = u < tr.L ? 'L' : u < tr.L + tr.T ? 'T' : 'R';
  return world.geo.paths[world.geo.lanesOfLeg[a][0] + m] || world.geo.lanesOfLeg[a].some((id) => world.geo.paths[id + m]) ? m : 'T';
}

function chooseLane(world: World, a: Approach, move: Move): string {
  let best = '';
  let load = Infinity;
  for (const id of world.geo.lanesOfLeg[a]) {
    if (!world.geo.paths[id + move]) continue;
    // Con carril exclusivo, los coches no usan el carril de autobús.
    if (world.settings.busLane === 1 && isBusLane(world.geo.laneMoves[id])) continue;
    const l = world.lanes[id].length + world.pending[id].length;
    if (l < load) {
      load = l;
      best = id;
    }
  }
  return best;
}

/** Carril de un autobús (el exclusivo si está activado) o de una ambulancia (el menos cargado). */
function chooseSpecialLane(world: World, a: Approach, kind: VehicleKind): string {
  const lanes = world.geo.lanesOfLeg[a].filter((id) => world.geo.paths[id + 'T']);
  if (kind === 'bus' && world.settings.busLane === 1) {
    const b = lanes.find((id) => isBusLane(world.geo.laneMoves[id]));
    if (b) return b;
  }
  let best = '';
  let load = Infinity;
  for (const id of lanes) {
    const l = world.lanes[id].length + world.pending[id].length;
    if (l < load) {
      load = l;
      best = id;
    }
  }
  return best;
}

function idm(v: number, dv: number, gap: number, a: number = CAR.a, v0: number = CAR.v0): number {
  const sStar = CAR.s0 + Math.max(0, v * CAR.T + (v * dv) / (2 * Math.sqrt(a * CAR.b)));
  const g = Math.max(gap, 0.1);
  return a * (1 - Math.pow(v / v0, 4) - (sStar / g) * (sStar / g));
}

const pathOf = (world: World, v: Vehicle): Path => world.geo.paths[v.lane + v.move];

/** Hueco crítico actual de un conductor: baja con la espera, con un mínimo. */
export const critGap = (v: Vehicle): number => Math.max(CAR.gapFloor, v.tcrit0 - CAR.impatience * v.waited);

/**
 * ¿Puede un vehículo que gira a la izquierda cruzar frente al tráfico opuesto (de frente y de vuelta
 * a la derecha)? Los opuestos que van a detenerse ante su semáforo no cuentan.
 */
function gapOK(world: World, v: Vehicle): boolean {
  const mine = pathOf(world, v);
  const margin = critGap(v) - CAR.gapNeed;
  for (const id of world.geo.lanesOfLeg[OPPOSITE[v.approach]]) {
    for (const u of world.lanes[id]) {
      if (u.move === 'L') continue;
      const uk = u.lane + u.move;
      const c = world.geo.conflicts[mine.key]?.[uk];
      const back = world.geo.conflicts[uk]?.[mine.key];
      if (!c || !back) continue;
      // Un opuesto que va a detenerse ante su rojo no cuenta; se mira su semáforo de ahora, no su decisión vieja.
      if (!u.crossed && u.decision === 'stop' && world.intersection.signals[groupOfVehicle(world, u)] !== 'green') continue;
      if (u.x - u.len > c.eB) continue; // ya pasó la zona de conflicto
      // Llegada del opuesto a la zona de conflicto: lo que tarde acelerando desde su velocidad actual
      // (si está parado en la cola, arranca) o a velocidad constante, lo que sea menor.
      const du = c.sB - u.x;
      const tt = u.x >= c.sB ? 0 : Math.min(du / Math.max(u.v, 0.1), (-u.v + Math.sqrt(u.v * u.v + 2 * CAR.a * du)) / CAR.a);
      // Tiempo que necesita para despejar la zona de conflicto desde su estado actual.
      // Primero llega a la línea (frenando hacia la velocidad de la curva) y luego recorre la zona.
      const vz = Math.min(v.v, CAR.vLeft);
      const tLine = -v.x / Math.max(Math.min(v.v, CAR.vLeft * 1.3), 3);
      const self = tLine + (-vz + Math.sqrt(vz * vz + 2 * CAR.a * (back.eB + v.len))) / CAR.a;
      if (tt < self + margin) return false;
    }
  }
  return true;
}

/**
 * Entrada a una glorieta: holgura (s) entre el momento en que el vehículo llegaría al punto de incorporación
 * y el momento en que llega el que ya circula. Infinity si nadie lo amenaza.
 */
function ringSlack(world: World, v: Vehicle): number {
  const mine = pathOf(world, v);
  let slack = Infinity;
  for (const id of world.geo.laneIds) {
    if (id === v.lane) continue;
    for (const u of world.lanes[id]) {
      if (!u.crossed && !u.committed) continue; // cuentan los que circulan y los que ya aceptaron entrar; los demás ceden por su cuenta
      const c = world.geo.conflicts[mine.key]?.[u.lane + u.move];
      if (!c) continue;
      if (u.x - u.len > c.sB + 2) {
        // Va adelante: solo estorba si la glorieta está atascada justo delante de mi incorporación (no se entra sin espacio).
        if (u.x - u.len < c.sB + 14 && u.v < 2.5) slack = -Infinity;
        continue;
      }
      const du = c.sB - u.x;
      const tt = du <= 0 ? 0 : Math.min(du / Math.max(u.v, 0.1), (-u.v + Math.sqrt(u.v * u.v + 2 * CAR.a * du)) / CAR.a);
      const vz = Math.min(v.v, CAR.vRing);
      const reach = (-v.x + c.sA) / Math.max(Math.min(v.v, CAR.vRing * 1.3), 3) + (-vz + Math.sqrt(vz * vz + 2 * CAR.a * 2)) / CAR.a;
      slack = Math.min(slack, tt - reach);
    }
  }
  return slack;
}

/** Vehículo más cercano por delante, en el espacio, entre los que ya están en la glorieta (cualquier carril). */
function spaceLeader(world: World, v: Vehicle): { gap: number; u: Vehicle } | null {
  const me = pointAt(pathOf(world, v), v.x);
  const cos = Math.cos(me.angle);
  const sin = Math.sin(me.angle);
  let best: { gap: number; u: Vehicle } | null = null;
  for (const id of world.geo.laneIds) {
    if (id === v.lane) continue;
    for (const u of world.lanes[id]) {
      if (u.x < -1) continue;
      const up = pointAt(pathOf(world, u), u.x - u.len / 2);
      const dx = up.x - me.x;
      const dy = up.y - me.y;
      const f = dx * cos + dy * sin;
      const l = -dx * sin + dy * cos;
      // Solo cuenta el que va por delante y en un sentido parecido (no el que se incorpora de lado).
      if (f > 0.3 && f < 30 && Math.abs(l) < 2.4 && Math.cos(up.angle - me.angle) > 0.5) {
        const gap = f - u.len / 2;
        if (!best || gap < best.gap) best = { gap, u };
      }
    }
  }
  return best;
}

export function step(world: World, dt: number = DT): void {
  if (dt !== DT) throw new Error('step: el paso fijo es DT; la velocidad ×N solo repite pasos');
  const { level, stats, geo } = world;
  const t = world.time;

  // 1. Llegadas (Poisson con semilla) a la cola de espera del carril elegido.
  for (const a of APPROACHES) {
    while (world.nextArrival[a] <= t) {
      const move = chooseMove(world, a);
      const id = chooseLane(world, a, move);
      if (id) world.pending[id].push({ t: world.nextArrival[a], move, kind: 'car' });
      stats.generated++;
      world.nextArrival[a] = nextArrival(world, a, world.nextArrival[a]);
    }
  }
  (level.special ?? []).forEach((sp, i) => {
    while (world.nextSpecial[i] <= t) {
      const id = chooseSpecialLane(world, sp.leg, sp.kind);
      if (id) world.pending[id].push({ t: world.nextSpecial[i], move: 'T', kind: sp.kind });
      stats.generated++;
      if (sp.at) {
        world.specialIdx[i]++;
        world.nextSpecial[i] = sp.at[world.specialIdx[i]] ?? Infinity;
      } else world.nextSpecial[i] += exponential(world.specialRng, (sp.perHour ?? 0) * world.settings.demandScale);
    }
  });

  // 2. Controlador: el mismo contrato para cualquier tipo de control.
  const inter = world.intersection;
  inter.signals = inter.controller.decide(world, inter, dt) as SignalCommands;

  if (level.peds) stepPeds(world);

  // 3a. Aceleraciones con el estado del paso anterior (ningún carril depende del orden de los demás).
  const { approach: L, exit } = level.geometry;
  const accs: Record<string, number[]> = {};
  for (const id of geo.laneIds) {
    const lane = world.lanes[id];
    const acc: number[] = new Array(lane.length);
    for (let i = 0; i < lane.length; i++) {
      const veh = lane[i];
      const group = groupOfVehicle(world, veh);
      const sig = inter.signals[group];
      if (sig === 'green') veh.decision = 'none';
      else if (!veh.crossed && veh.decision === 'none') {
        const canStop = -veh.x >= veh.v * CAR.tReact + (veh.v * veh.v) / (2 * CAR.bStop);
        let go = !canStop;
        if (go && veh.move !== 'T') {
          // Quien gira frena para la curva y llega más tarde: solo pasa si llega a la línea durante el amarillo.
          const vT = veh.move === 'L' ? CAR.vLeft : CAR.vRight;
          if (-veh.x / Math.max((veh.v + vT) / 2, 2) > 2.5) go = false;
        }
        // La izquierda permitida nunca pasa «porque no alcanza a frenar»: va despacio y solo cruza si aceptó un hueco.
        if (veh.move === 'L' && group === veh.approach && !veh.committed) go = false;
        veh.decision = go ? 'go' : 'stop';
      }
      // Quien gira frena antes de la curva y llega más tarde de lo previsto: con rojo, si aún puede detenerse, se detiene.
      if (veh.move !== 'T' && sig === 'red' && veh.decision === 'go' && !veh.committed && !veh.crossed) {
        if (-veh.x >= veh.v * CAR.tReact + (veh.v * veh.v) / (2 * CAR.bStop)) veh.decision = 'stop';
      }
      // Izquierda permitida: cede el paso al tráfico opuesto; con el amarillo, el primero de la fila despeja.
      let yieldStop = false;
      if (level.ring && (i === 0 || lane[i - 1].crossed) && !veh.crossed && !veh.committed && -veh.x < CAR.yieldZone) {
        // Glorieta: se cede el paso al que ya circula. La impaciencia baja la holgura exigida: con la espera larga
        // se acepta un hueco más corto. No se cuenta como evento de riesgo (en una glorieta los choques graves a
        // ángulo recto no existen); el costo de una glorieta saturada es la demora, que sí se mide.
        const slack = ringSlack(world, veh);
        // Nunca se acepta un hueco negativo (chocarían): la impaciencia solo acorta la holgura de seguridad.
        const need = Math.max(0.3, critGap(veh) - CAR.ringNeed);
        if (slack >= need) {
          veh.committed = true;
        } else {
          yieldStop = true;
          veh.waited += dt;
        }
      }
      if (!level.ring && veh.move === 'L' && group === veh.approach && !veh.crossed) {
        if (veh.committed) veh.decision = 'go';
        else if (-veh.x < CAR.yieldZone) {
          const ok = gapOK(world, veh);
          if (sig === 'green') {
            if (ok) {
              veh.committed = true;
              veh.decision = 'go';
            } else yieldStop = true;
          } else if (sig === 'yellow' && veh.decision === 'stop' && i === 0 && -veh.x < 8 && veh.v < 2 && ok) {
            veh.committed = true;
            veh.decision = 'go';
          }
        }
      }
      // La impaciencia solo crece mientras espera un hueco con el verde, no mientras espera el verde.
      if (yieldStop) veh.waited += dt;
      const K = KIND[veh.kind];
      let v0e: number = K.v0;
      if (veh.move !== 'T' || level.ring) {
        const vT = level.ring ? CAR.vRing : veh.move === 'L' ? CAR.vLeft : CAR.vRight;
        const len = pathOf(world, veh).length;
        if (veh.x < 0) v0e = Math.min(K.v0, Math.sqrt(vT * vT + 2 * CAR.b * -veh.x));
        else if (veh.x - veh.len < len) v0e = vT;
      }
      // Peatones cruzando la rama de salida: quien llega espera en la línea de alto; quien ya está en la caja, antes del paso.
      let pedStop = false;
      let pedGap = 0;
      if (level.peds) {
        const path = pathOf(world, veh);
        if (world.peds[path.exit].crossing.length > 0) {
          if (!veh.crossed && -veh.x < 30) pedStop = true;
          else if (veh.crossed && veh.x < path.length - 1.5) {
            pedStop = true;
            pedGap = path.length - 1.5 - veh.x;
          }
        }
      }
      let a_i = K.a * (1 - Math.pow(veh.v / v0e, 4));
      if (veh.move !== 'T' || level.ring) a_i = Math.max(a_i, -6);
      const lead = i > 0 ? lane[i - 1] : undefined;
      if (lead) a_i = Math.min(a_i, idm(veh.v, veh.v - lead.v, lead.x - lead.len - veh.x, K.a, K.v0));
      if (level.ring && veh.x > -3) {
        const sl = spaceLeader(world, veh);
        if (sl) a_i = Math.min(a_i, idm(veh.v, veh.v - sl.u.v, sl.gap, K.a, K.v0));
      }
      if (!veh.crossed && (veh.decision === 'stop' || yieldStop || pedStop)) a_i = Math.min(a_i, idm(veh.v, veh.v, -veh.x, K.a, K.v0));
      else if (pedStop && veh.crossed) a_i = Math.min(a_i, idm(veh.v, veh.v, pedGap, K.a, K.v0));
      // Parada de autobús: se detiene en su sitio, espera el ascenso y descenso, y sigue.
      if (veh.kind === 'bus' && !veh.stopDone && level.busStop) {
        const gap = -level.busStop.x - veh.x;
        if (gap < -0.5) veh.stopDone = true;
        else {
          if (gap < CAR.s0 + 1.5 && veh.v < 0.3) {
            veh.dwellLeft -= dt;
            if (veh.dwellLeft <= 0) veh.stopDone = true;
          }
          if (!veh.stopDone) a_i = Math.min(a_i, idm(veh.v, veh.v, gap, K.a, K.v0));
        }
      }
      acc[i] = a_i;
    }
    accs[id] = acc;
  }

  // 3b. Avance, cruce de la línea de alto y salida del mapa.
  for (const id of geo.laneIds) {
    const lane = world.lanes[id];
    const acc = accs[id];
    for (let i = 0; i < lane.length; i++) {
      const veh = lane[i];
      veh.px = veh.x;
      veh.v = Math.max(0, veh.v + acc[i] * dt);
      veh.x += veh.v * dt;
      if (!veh.crossed && veh.x >= 0) {
        veh.crossed = true;
        stats.crossed++;
        // Cruzar la línea con SU semáforo en rojo es un evento de riesgo.
        // Un giro a la izquierda ya comprometido (aceptó un hueco con verde o amarillo) no cuenta como cruce en rojo.
        if (inter.signals[groupOfVehicle(world, veh)] === 'red' && !veh.committed) stats.conflicts++;
        const dly = t + dt - veh.tGen - L / KIND[veh.kind].v0;
        stats.sumDelayCrossed += dly;
        const kk = (stats.kinds[veh.kind] ??= { n: 0, sum: 0 });
        kk.n++;
        kk.sum += dly;
      }
      // Una parada por vehículo: cuenta a quien tuvo que detenerse antes de la línea.
      if (!veh.stopped && veh.v < 0.3 && !veh.crossed) {
        veh.stopped = true;
        stats.stops++;
      }
    }
    for (let i = lane.length - 1; i >= 0; i--) {
      if (lane[i].x - lane[i].len > pathOf(world, lane[i]).length + exit) {
        world.exits.push({ t: world.time, leg: pathOf(world, lane[i]).exit, kind: lane[i].kind });
        lane.splice(i, 1);
        stats.exited++;
      }
    }
  }

  // 3c. Conflictos entre movimientos que se cruzan: dos vehículos en movimiento dentro de la zona
  // de conflicto de sus trayectorias. Uno que espera detenido su hueco no cuenta.
  const inside = level.ring ? [] : inBox(world).filter((v) => v.v > 0.5);
  const now = new Set<string>();
  for (let i = 0; i < inside.length; i++) {
    for (let j = i + 1; j < inside.length; j++) {
      const a = inside[i];
      const b = inside[j];
      if (a.lane === b.lane) continue;
      const cab = geo.conflicts[a.lane + a.move]?.[b.lane + b.move];
      const cba = geo.conflicts[b.lane + b.move]?.[a.lane + a.move];
      if (!cab || !cba) continue;
      const inA = a.x >= cba.sB - 0.5 && a.x - a.len <= cba.eB;
      const inB = b.x >= cab.sB - 0.5 && b.x - b.len <= cab.eB;
      if (!inA || !inB) continue;
      const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
      now.add(key);
      if (!world.pairs.has(key)) stats.conflicts++;
    }
  }
  world.pairs = now;

  // 4. Ingreso de vehículos pendientes si hay hueco en la entrada.
  for (const id of geo.laneIds) {
    const lane = world.lanes[id];
    const q = world.pending[id];
    while (q.length) {
      const last = lane.length ? lane[lane.length - 1] : undefined;
      const rear = last ? last.x - last.len : Infinity;
      const nk = q[0].kind;
      if (rear < -L + CAR.entryGap + KIND[nk].len) break;
      const next = q.shift() as { t: number; move: Move; kind: VehicleKind };
      const v: Vehicle = {
        id: world.nextId++,
        approach: geo.laneLeg[id],
        lane: id,
        move: next.move,
        committed: false,
        tcrit0: next.move === 'L' || level.ring ? CAR.gapMin + CAR.gapRange * nextRandom(world.gapRng) : 0,
        waited: 0,
        x: -L,
        px: -L,
        v: last ? Math.min(KIND[next.kind].v0, last.v) : KIND[next.kind].v0,
        len: KIND[next.kind].len,
        kind: next.kind,
        dwellLeft: next.kind === 'bus' ? (level.busStop?.dwell ?? 0) : 0,
        stopDone: next.kind !== 'bus' || !level.busStop,
        tGen: next.t,
        decision: 'none',
        crossed: false,
        stopped: false,
      };
      lane.push(v);
    }
  }

  // 5. Cola máxima: la mayor de las filas (vehículos detenidos + en espera de ingreso).
  for (const id of geo.laneIds) {
    let qa = world.pending[id].length;
    for (const veh of world.lanes[id]) if (!veh.crossed && veh.v < 1) qa++;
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
  // Acumuladores por tipo (lo cruzado más lo que sigue esperando), solo para los puntajes con vehículos especiales.
  const kSum: Record<string, number> = {};
  const kN: Record<string, number> = {};
  for (const [k, v] of Object.entries(stats.kinds)) {
    kSum[k] = v.sum;
    kN[k] = v.n;
  }
  for (const id of world.geo.laneIds) {
    for (const g of world.pending[id]) {
      sum += world.time - g.t;
      n++;
      queueNow++;
      kSum[g.kind] = (kSum[g.kind] ?? 0) + (world.time - g.t);
      kN[g.kind] = (kN[g.kind] ?? 0) + 1;
    }
    for (const veh of world.lanes[id]) {
      if (veh.crossed) continue;
      const d = world.time - veh.tGen - (veh.x + L) / KIND[veh.kind].v0;
      sum += d;
      n++;
      kSum[veh.kind] = (kSum[veh.kind] ?? 0) + d;
      kN[veh.kind] = (kN[veh.kind] ?? 0) + 1;
      if (veh.v < 1) queueNow++;
    }
  }
  const meanDelay = n > 0 ? sum / n : 0;
  let pedSum = stats.sumPedDelay;
  let pedN = stats.pedCrossed;
  for (const leg of world.geo.legs) {
    for (const p of world.peds[leg].waiting) {
      pedSum += world.time - p.t;
      pedN++;
    }
  }
  const pedDelay = pedN > 0 ? pedSum / pedN : 0;
  const mean = (k: string) => ((kN[k] ?? 0) > 0 ? kSum[k] / kN[k] : 0);
  const busDelay = mean('bus');
  const ambDelay = mean('amb');
  let score = meanDelay;
  if (level.scoring === 'persons') {
    // Demora por persona: cada vehículo pesa por sus ocupantes (1,4 coche, 30 autobús) y cada peatón por 1.
    let num = pedSum;
    let den = pedN;
    for (const k of Object.keys(kN)) {
      num += KIND[k as VehicleKind].occ * kSum[k];
      den += KIND[k as VehicleKind].occ * kN[k];
    }
    if (den > 0) score = num / den;
  } else if (level.scoring === 'amb') {
    score = meanDelay + 2 * ambDelay;
  } else if (level.peds && n + pedN > 0) {
    // Nivel de peatones (9): demora por persona con 1,4 personas por vehículo.
    score = (1.4 * sum + pedSum) / (1.4 * n + pedN);
  }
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
    pedDelay,
    delaySum: sum,
    delayN: n,
    busDelay,
    ambDelay,
    score,
  };
}

export function runFor(world: World, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) step(world);
}

/** Vehículos dentro del cruce (entre la línea de alto y el fin de su trayectoria en la caja). */
export function inBox(world: World): Vehicle[] {
  const out: Vehicle[] = [];
  for (const id of world.geo.laneIds) {
    for (const v of world.lanes[id]) if (v.x > 0 && v.x - v.len < pathOf(world, v).length) out.push(v);
  }
  return out;
}
