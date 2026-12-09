/**
 * Línea de transporte público en una dimensión (fase 1: solo motor, sin UI ni render).
 *
 * Un circuito cerrado de longitud `length` con paradas; N unidades circulan en un solo sentido por la
 * misma vía y NO se adelantan. Los pasajeros llegan a cada parada con su propio RNG (las llegadas no
 * dependen de lo que hagan los autobuses ni los controles), suben en orden de llegada y bajan según la
 * fracción de descenso de cada parada. El tiempo de parada depende de cuántos suben y bajan: esa es la
 * causa del amontonamiento (quien va atrasado encuentra más gente y se atrasa más).
 *
 * Modelo, supuestos y limitaciones: docs/SPEC.md §13, «Línea de transporte (fase 1)».
 */
import { exponential } from './rng';

/** Paso fijo de la línea (s). El tiempo se cuenta en pasos enteros, como en `world.ts`. */
export const LINE_DT = 0.5;

export interface LineStop {
  /** Posición a lo largo del circuito (m), 0 ≤ x < length. Las paradas van en orden creciente de x. */
  x: number;
  /** Pasajeros que llegan a la parada por minuto. */
  demand: number;
  /** Fracción de los que van a bordo que desciende en esta parada (0 a 1). */
  alight: number;
  /** Parada de control: aquí se aplica la retención (`hold`). */
  control?: boolean;
}

export interface LineIncident {
  /** Instante a partir del cual ocurre la avería (s). */
  t0: number;
  /** Punto del circuito donde la unidad queda descompuesta (m): se avería la primera que pasa por x desde t0. */
  x: number;
  /** Unidad de relevo: llega `arrive` s después de la avería; el transbordo tarda `transfer` s. No despeja el carril. */
  relief?: { arrive: number; transfer: number };
  /** Grúa: retira la unidad y despeja el carril `clear` s después de la avería. */
  tow?: { clear: number };
  /** Retorno corto de los que vienen detrás: dan la vuelta en la última parada útil antes del bloqueo (`turnTime` s). */
  shortTurn?: { turnTime: number };
}

export interface LineConfig {
  /** Longitud del circuito (m). */
  length: number;
  stops: LineStop[];
  /** Número de unidades en servicio. */
  buses: number;
  /** Velocidad de crucero entre paradas (m/s). */
  speed: number;
  /** Capacidad de cada unidad (pasajeros). */
  capacity: number;
  /** Intervalo programado (s). Por defecto, ciclo nominal / unidades. */
  headway: number;
  /** Tiempo fijo de puertas por parada (s). */
  doorTime: number;
  /** Segundos por pasajero que sube. */
  boardTime: number;
  /** Segundos por pasajero que baja. */
  alightTime: number;
  /** Separación mínima entre unidades en la misma vía (m). No se adelantan. */
  minGap: number;
  /** Llegadas de pasajeros: Poisson (por defecto) o a intervalo fijo (para pruebas sin variabilidad). */
  arrivals: 'poisson' | 'regular';
  /** Retención: en las paradas de control la unidad no sale hasta `headway` s después de la salida de la de adelante. */
  hold?: { headway: number };
  /** Tope del tiempo de parada (s): pasado el tope ya no sube nadie. */
  maxDwell?: number;
  /** Perturbaciones: la unidad `bus` queda detenida `seconds` s a partir del instante `t`. */
  delays?: { bus: number; t: number; seconds: number }[];
  incident?: LineIncident;
  /** Las métricas ignoran lo ocurrido antes de este instante (s). */
  warmup?: number;
}

export interface LineMetrics {
  /** Intervalo programado con el que se mide el amontonamiento (s). */
  headwayTarget: number;
  generated: number;
  boarded: number;
  /** Siguen esperando al terminar. */
  waiting: number;
  /** Espera media (s), de la llegada a la parada hasta subir; incluye a quienes siguen esperando. */
  meanWait: number;
  p95Wait: number;
  /** Espera media solo de quienes subieron (s). */
  meanWaitBoarded: number;
  /** Intervalos observados (entre salidas consecutivas de una misma parada). */
  headways: number;
  headwayMean: number;
  headwayCv: number;
  /** % de intervalos menores que el 25 % del programado. */
  bunchedPct: number;
  /** Pasajeros (únicos) que no cupieron en alguna unidad. */
  leftBehind: number;
  /** Pasajeros (únicos) que se quedaron por el tope de tiempo de parada. */
  cutOff: number;
  alighted: number;
  /** Tiempo medio a bordo de quienes terminaron su viaje (s). */
  meanOnboard: number;
  /** Pasajeros de la unidad descompuesta que siguen varados al terminar. */
  strandedPassengers: number;
  /** Unidades descompuestas que siguen en el carril al terminar. */
  brokenUnits: number;
  /** Máximo de unidades detenidas a la vez detrás de otra. */
  maxBlocked: number;
  /** Tiempo total de unidades detenidas detrás de otra (unidad·s). */
  blockedBusSeconds: number;
  /** Costo de la retención: pasajero·s a bordo de unidades retenidas. */
  heldPassengerSeconds: number;
  shortTurns: number;
  /** Costo operativo: unidades × horas. */
  unitHours: number;
}

export interface LineBus {
  id: number;
  /** Posición en el circuito (m), 0 ≤ x < length. */
  x: number;
  /** run: circula; dwell: en parada; transfer: recibe a los varados; turn: dando la vuelta (fuera de la vía); broken: descompuesta; gone: retirada. */
  state: 'run' | 'dwell' | 'transfer' | 'turn' | 'broken' | 'gone';
  /** Parada en la que está (dwell) o la siguiente que atenderá (run). */
  stop: number;
  /** Distancia que falta a la siguiente parada (m). */
  toStop: number;
  /** Instante en que subió cada pasajero a bordo, del más antiguo al más reciente. */
  pax: number[];
  /** Tiempo que falta para terminar la acción en curso (s). */
  busy: number;
  toAlight: number;
  /** Fracción de pasajero pendiente de bajar (el descenso es determinista, sin RNG). */
  carry: number;
  dwellStart: number;
  /** Segundos de detención forzada pendientes (perturbación). */
  stall: number;
  /** Tiempo sobrante del paso anterior (s), para que el paso fijo no robe tiempo en cada parada. */
  credit: number;
  blocked: boolean;
  skipPool: boolean;
  /** Entrada en servicio y retiro (s), para el costo operativo. */
  since: number;
  until: number | null;
}

interface Waiting {
  t: number;
  denied: boolean;
  cut: boolean;
}

export interface Line {
  cfg: LineConfig;
  time: number;
  ticks: number;
  buses: LineBus[];
  queues: Waiting[][];
  rngs: { s: number }[];
  nextArrival: number[];
  lastDeparture: (number | null)[];
  delaysDone: boolean[];
  /** Pasajeros de la unidad descompuesta, esperando en el punto de la avería (instante en que subieron). */
  pool: number[];
  incident: { bus: number | null; t: number; cleared: boolean; reliefDone: boolean; turnStop: number };
  rec: {
    /** Por pasajero que subió: instante de llegada a la parada y espera. */
    arr: number[];
    wait: number[];
    hw: { t: number; stop: number; h: number }[];
    trips: { t: number; dur: number }[];
    denied: number[];
    cut: number[];
    maxBlocked: number;
    blockedBusSeconds: number;
    heldPassengerSeconds: number;
    shortTurns: number;
  };
}

/**
 * Valores por defecto. Todos son SUPUESTOS de un autobús urbano genérico, NO datos de Querétaro ni de
 * ninguna ciudad, y son editables por nivel:
 * - doorTime 4 s: SUPUESTO. Cae en el rango de 2 a 5 s para abrir y cerrar puertas que dan unos apuntes
 *   del IIT Delhi (Kumar, 2024; fuente [28] de docs/investigacion-queretaro.md, confianza media). Aquí
 *   incluye además lo que se pierde al frenar y arrancar, que el modelo no simula.
 * - boardTime 3 s y alightTime 2 s por pasajero: SUPUESTO sin fuente verificada (subir con pago a bordo
 *   tarda más que bajar). El manual de referencia (TCQSM) no se pudo abrir; no se le atribuye ninguna cifra.
 * - speed 7 m/s (≈ 25 km/h) entre paradas, capacity 80 pasajeros, minGap 15 m (un autobús de 12 m más
 *   holgura), transferTime 60 s (transbordo desde una unidad descompuesta): SUPUESTOS.
 */
export const LINE_DEFAULTS = {
  speed: 7,
  capacity: 80,
  doorTime: 4,
  boardTime: 3,
  alightTime: 2,
  minGap: 15,
  arrivals: 'poisson' as 'poisson' | 'regular',
  transferTime: 60,
};

type LineInput = Partial<LineConfig> & Pick<LineConfig, 'length' | 'stops' | 'buses'>;

function merged(input: LineInput) {
  const { transferTime: _t, ...defaults } = LINE_DEFAULTS;
  return { ...defaults, ...input };
}

/** Vuelta sin pasajeros (s): recorrido más el tiempo de puertas de cada parada. */
function freeCycle(c: ReturnType<typeof merged>): number {
  return c.length / c.speed + c.stops.length * c.doorTime;
}

/**
 * Tiempo de una vuelta en régimen regular (s): C = (L/v + paradas·puertas) / (1 − Σλ·(sube + baja)/N),
 * con λ en pasajeros/s. Cada unidad recoge en cada parada lo que llegó en un intervalo C/N, y todos los
 * que suben bajan. Si el denominador no es positivo la línea no da abasto y devuelve Infinity.
 */
export function nominalCycle(input: LineInput): number {
  const c = merged(input);
  const lambda = c.stops.reduce((a, s) => a + s.demand / 60, 0);
  const load = (lambda * (c.boardTime + c.alightTime)) / c.buses;
  return load < 1 ? freeCycle(c) / (1 - load) : Infinity;
}

/** Configuración completa: valores por defecto, validación e intervalo programado. */
export function lineConfig(input: LineInput): LineConfig {
  const c = merged(input);
  if (!(c.length > 0) || !(c.speed > 0) || c.buses < 1 || !Number.isInteger(c.buses)) throw new Error('línea: configuración inválida');
  c.stops.forEach((s, i) => {
    if (s.x < 0 || s.x >= c.length || (i > 0 && s.x <= c.stops[i - 1].x)) throw new Error('línea: paradas fuera del circuito o desordenadas');
  });
  if (c.buses * c.minGap * 2 > c.length) throw new Error('línea: demasiadas unidades para el circuito');
  const nominal = nominalCycle(input);
  const headway = input.headway ?? (Number.isFinite(nominal) ? nominal : freeCycle(c)) / c.buses;
  return { ...c, headway };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Índice de la primera parada en o después de x, y distancia hasta ella. */
function stopAhead(cfg: LineConfig, x: number): { stop: number; d: number } {
  let best = { stop: 0, d: Infinity };
  cfg.stops.forEach((s, i) => {
    const d = mod(s.x - x, cfg.length);
    if (d < best.d) best = { stop: i, d };
  });
  return best;
}

function newBus(id: number, x: number, since: number): LineBus {
  return { id, x, state: 'run', stop: 0, toStop: 0, pax: [], busy: 0, toAlight: 0, carry: 0, dwellStart: 0, stall: 0, credit: 0, blocked: false, skipPool: false, since, until: null };
}

/**
 * Crea la línea. Despacho inicial uniforme: las unidades se reparten a intervalos iguales EN TIEMPO
 * (ciclo nominal / N) a lo largo de la trayectoria nominal, no a distancias iguales.
 */
export function createLine(input: LineInput, seed: number): Line {
  const cfg = lineConfig(input);
  const S = cfg.stops.length;
  const nominal = nominalCycle(input);
  const H0 = (Number.isFinite(nominal) ? nominal : freeCycle(merged(input))) / cfg.buses;
  const lambdaMean = S > 0 ? cfg.stops.reduce((a, s) => a + s.demand / 60, 0) / S : 0;
  // Trayectoria nominal: tramos de marcha y de parada, en orden.
  const legs: { t0: number; t1: number; x0: number; stop: number; dwell: boolean }[] = [];
  let t = 0;
  let x = 0;
  cfg.stops.forEach((s, i) => {
    legs.push({ t0: t, t1: t + (s.x - x) / cfg.speed, x0: x, stop: i, dwell: false });
    t += (s.x - x) / cfg.speed;
    x = s.x;
    const dwell = cfg.doorTime + H0 * ((s.demand / 60) * cfg.boardTime + lambdaMean * cfg.alightTime);
    legs.push({ t0: t, t1: t + dwell, x0: x, stop: i, dwell: true });
    t += dwell;
  });
  legs.push({ t0: t, t1: Infinity, x0: x, stop: 0, dwell: false });

  const buses = Array.from({ length: cfg.buses }, (_, k) => {
    const tau = k * H0;
    const leg = legs.find((l) => tau < l.t1) ?? legs[legs.length - 1];
    const b = newBus(k, leg.x0, 0);
    if (leg.dwell) {
      b.state = 'dwell';
      b.stop = leg.stop;
      b.busy = Math.max(0, cfg.doorTime - (tau - leg.t0));
    } else {
      b.x = mod(leg.x0 + cfg.speed * (tau - leg.t0), cfg.length);
      const ahead = S > 0 ? stopAhead(cfg, b.x) : { stop: 0, d: Infinity };
      b.stop = ahead.stop;
      b.toStop = ahead.d;
    }
    return b;
  });

  // Un RNG por parada: las llegadas son las mismas con cualquier flota o control (comparaciones pareadas).
  const rngs = cfg.stops.map((_, i) => ({ s: (Math.imul(seed, 0x9e3779b1) + Math.imul(i + 1, 0x85ebca6b)) >>> 0 }));
  const nextArrival = cfg.stops.map((s, i) => (s.demand <= 0 ? Infinity : cfg.arrivals === 'regular' ? 30 / s.demand : exponential(rngs[i], s.demand * 60)));
  return {
    cfg,
    time: 0,
    ticks: 0,
    buses,
    queues: cfg.stops.map(() => []),
    rngs,
    nextArrival,
    lastDeparture: cfg.stops.map(() => null),
    delaysDone: (cfg.delays ?? []).map(() => false),
    pool: [],
    incident: { bus: null, t: 0, cleared: false, reliefDone: false, turnStop: -1 },
    rec: { arr: [], wait: [], hw: [], trips: [], denied: [], cut: [], maxBlocked: 0, blockedBusSeconds: 0, heldPassengerSeconds: 0, shortTurns: 0 },
  };
}

const onLane = (b: LineBus) => b.state !== 'gone' && b.state !== 'turn';

/** ¿Cabe una unidad en x sin encimarse con otra? */
function isFree(line: Line, x: number, except: LineBus | null): boolean {
  const { length, minGap } = line.cfg;
  return line.buses.every((b) => b === except || !onLane(b) || Math.min(mod(b.x - x, length), mod(x - b.x, length)) >= minGap - 1e-9);
}

/**
 * Parada donde dan la vuelta los que vienen detrás del bloqueo. SUPUESTO geométrico: el circuito es una
 * ruta de ida y vuelta por la misma calle, así que el punto x y el punto (L − x) están uno frente al
 * otro. Se elige la parada más cercana antes del bloqueo cuyo punto de enfrente queda después de él.
 */
function turnStopFor(cfg: LineConfig, xInc: number): number {
  let best = -1;
  let bestD = Infinity;
  cfg.stops.forEach((s, i) => {
    const d = mod(xInc - s.x, cfg.length);
    const jump = mod(cfg.length - 2 * s.x, cfg.length);
    if (d > 0 && jump > d && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

function depart(line: Line, b: LineBus, inst: number): void {
  const { cfg, rec } = line;
  const s = b.stop;
  const queue = line.queues[s];
  if (queue.length > 0) {
    const full = b.pax.length >= cfg.capacity;
    for (const p of queue) {
      if (full && !p.denied) {
        p.denied = true;
        rec.denied.push(inst);
      } else if (!full && !p.cut) {
        p.cut = true;
        rec.cut.push(inst);
      }
    }
  }
  const last = line.lastDeparture[s];
  if (last !== null) rec.hw.push({ t: inst, stop: s, h: inst - last });
  line.lastDeparture[s] = inst;
  const inc = line.incident;
  if (inc.bus !== null && !inc.cleared && cfg.incident?.shortTurn && s === inc.turnStop) {
    b.state = 'turn';
    b.busy += cfg.incident.shortTurn.turnTime;
    rec.shortTurns++;
    return;
  }
  b.state = 'run';
  b.stop = (s + 1) % cfg.stops.length;
  b.toStop = mod(cfg.stops[b.stop].x - b.x, cfg.length) || cfg.length;
  b.credit = -b.busy;
  b.busy = 0;
}

/** Avanza un paso fijo (LINE_DT). */
export function stepLine(line: Line): void {
  const { cfg, rec } = line;
  const L = cfg.length;
  const now = line.time;
  const end = now + LINE_DT;
  const inc = line.incident;

  // 1. Llegadas de pasajeros.
  cfg.stops.forEach((s, i) => {
    while (line.nextArrival[i] <= now) {
      line.queues[i].push({ t: line.nextArrival[i], denied: false, cut: false });
      line.nextArrival[i] += cfg.arrivals === 'regular' ? 60 / s.demand : exponential(line.rngs[i], s.demand * 60);
    }
  });

  // 2. Perturbaciones.
  (cfg.delays ?? []).forEach((d, i) => {
    if (!line.delaysDone[i] && now >= d.t) {
      line.delaysDone[i] = true;
      if (line.buses[d.bus]) line.buses[d.bus].stall += d.seconds;
    }
  });

  // 3. Respuestas al incidente y unidades que terminan de dar la vuelta.
  if (inc.bus !== null && cfg.incident) {
    const { tow, relief, x: xi } = cfg.incident;
    if (tow && !inc.cleared && now >= inc.t + tow.clear) {
      const broken = line.buses[inc.bus];
      broken.state = 'gone';
      broken.until = now;
      inc.cleared = true;
    }
    if (relief && !inc.reliefDone && now >= inc.t + relief.arrive) {
      const xr = inc.cleared ? xi : mod(xi + cfg.minGap, L);
      if (isFree(line, xr, line.buses[inc.bus])) {
        // La unidad de relevo cuenta en el costo desde la avería (se despacha entonces): SUPUESTO.
        const r = newBus(line.buses.length, xr, inc.t);
        const ahead = stopAhead(cfg, xr);
        r.stop = ahead.stop;
        r.toStop = ahead.d;
        r.state = 'transfer';
        r.busy = line.pool.length > 0 ? relief.transfer : 0;
        r.skipPool = true;
        line.buses.push(r);
        inc.reliefDone = true;
      }
    }
  }
  for (const b of line.buses) {
    if (b.state !== 'turn') continue;
    b.busy -= LINE_DT;
    const xm = mod(L - b.x, L);
    if (b.busy <= 0 && isFree(line, xm, b)) {
      b.x = xm;
      const ahead = stopAhead(cfg, xm);
      b.stop = ahead.stop;
      b.toStop = ahead.d;
      b.state = 'run';
      b.busy = 0;
      b.credit = 0;
      b.skipPool = false;
    }
  }

  // 4. Quién va delante de quién (posiciones al inicio del paso).
  const lane = line.buses.filter(onLane).sort((p, q) => p.x - q.x || p.id - q.id);
  const gapOf = new Map<number, number>();
  lane.forEach((b, k) => {
    const leader = lane[(k + 1) % lane.length];
    gapOf.set(b.id, mod(leader.x - b.x, L) || L);
  });
  const armed = !!cfg.incident && inc.bus === null && now >= cfg.incident.t0;
  const transfer = cfg.incident?.relief?.transfer ?? LINE_DEFAULTS.transferTime;

  // 5. Unidades.
  let blockedNow = 0;
  for (const b of line.buses) {
    b.blocked = false;
    if (b.state === 'run') {
      if (b.stall > 0) {
        b.stall -= LINE_DT;
        b.credit = 0;
        continue;
      }
      const dist = cfg.speed * (LINE_DT + b.credit);
      b.credit = 0;
      let limit = dist;
      let why: 'free' | 'stop' | 'break' | 'pool' | 'blocked' = 'free';
      if (b.toStop <= limit) {
        limit = b.toStop;
        why = 'stop';
      }
      if (armed && line.incident.bus === null) {
        const d = mod(cfg.incident!.x - b.x, L);
        if (d < limit) {
          limit = d;
          why = 'break';
        }
      }
      if (line.pool.length > 0 && inc.cleared && cfg.incident) {
        const d = mod(cfg.incident.x - b.x, L);
        if (b.skipPool && d > 1e-6) b.skipPool = false;
        if (!b.skipPool && b.pax.length < cfg.capacity && d < limit) {
          limit = d;
          why = 'pool';
        }
      }
      const free = Math.max(0, gapOf.get(b.id)! - cfg.minGap);
      if (free < limit) {
        limit = free;
        why = 'blocked';
      }
      b.x = mod(b.x + limit, L);
      b.toStop -= limit;
      const rem = (dist - limit) / cfg.speed;
      if (why === 'stop') {
        b.state = 'dwell';
        b.dwellStart = end - rem;
        const want = b.pax.length * cfg.stops[b.stop].alight + b.carry;
        b.toAlight = Math.min(b.pax.length, Math.floor(want + 1e-9));
        b.carry = Math.max(0, want - b.toAlight);
        b.busy = cfg.doorTime - rem;
      } else if (why === 'break') {
        b.state = 'broken';
        inc.bus = b.id;
        inc.t = end - rem;
        inc.turnStop = turnStopFor(cfg, cfg.incident!.x);
        line.pool = b.pax;
        b.pax = [];
      } else if (why === 'pool') {
        b.state = 'transfer';
        b.busy = transfer - rem;
        b.skipPool = true;
      } else if (why === 'blocked' && limit < 1e-9) {
        b.blocked = true;
        blockedNow++;
      }
    } else if (b.state === 'dwell') {
      b.busy -= LINE_DT;
      const stop = cfg.stops[b.stop];
      const queue = line.queues[b.stop];
      while (b.busy <= 0 && b.state === 'dwell') {
        const inst = end + b.busy;
        if (b.toAlight > 0) {
          const boardedAt = b.pax.shift()!;
          rec.trips.push({ t: inst, dur: inst - boardedAt });
          b.toAlight--;
          b.busy += cfg.alightTime;
        } else if (queue.length > 0 && b.pax.length < cfg.capacity && (cfg.maxDwell === undefined || inst - b.dwellStart < cfg.maxDwell)) {
          const p = queue.shift()!;
          rec.arr.push(p.t);
          rec.wait.push(Math.max(0, inst - p.t));
          b.pax.push(inst);
          b.busy += cfg.boardTime;
        } else {
          const last = line.lastDeparture[b.stop];
          if (stop.control && cfg.hold && last !== null && inst < last + cfg.hold.headway) {
            // Retenida con las puertas abiertas: quien llegue mientras tanto puede subir.
            rec.heldPassengerSeconds += b.pax.length * LINE_DT;
            b.busy = 0;
            break;
          }
          depart(line, b, inst);
        }
      }
    } else if (b.state === 'transfer') {
      b.busy -= LINE_DT;
      if (b.busy <= 0) {
        const room = cfg.capacity - b.pax.length;
        b.pax = [...b.pax, ...line.pool.splice(0, room)].sort((p, q) => p - q);
        b.state = 'run';
        b.credit = -b.busy;
        b.busy = 0;
      }
    }
  }
  rec.maxBlocked = Math.max(rec.maxBlocked, blockedNow);
  rec.blockedBusSeconds += blockedNow * LINE_DT;

  line.ticks++;
  line.time = line.ticks * LINE_DT;
}

export function runLine(line: Line, seconds: number): void {
  const n = Math.round(seconds / LINE_DT);
  for (let i = 0; i < n; i++) stepLine(line);
}

/**
 * Métricas de la corrida. Los pasajeros se cuentan por su instante de llegada a la parada y los
 * intervalos y viajes por el instante en que ocurren, dentro de [from, to). Por defecto, desde `warmup`.
 */
export function lineMetrics(line: Line, from: number = line.cfg.warmup ?? 0, to = Infinity): LineMetrics {
  const { cfg, rec } = line;
  const inWin = (t: number) => t >= from && t < to;
  const boardedWaits = rec.wait.filter((_, i) => inWin(rec.arr[i]));
  // Quienes siguen esperando cuentan con lo que llevan esperado: una línea parada no debe parecer buena.
  const pending = line.queues.flatMap((q) => q.filter((p) => inWin(p.t)).map((p) => line.time - p.t));
  const waits = [...boardedWaits, ...pending].sort((a, b) => a - b);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const avg = (xs: number[]) => (xs.length > 0 ? sum(xs) / xs.length : 0);
  const hs = rec.hw.filter((h) => inWin(h.t)).map((h) => h.h);
  const hMean = avg(hs);
  const hSd = Math.sqrt(avg(hs.map((h) => (h - hMean) ** 2)));
  const trips = rec.trips.filter((r) => inWin(r.t)).map((r) => r.dur);
  return {
    headwayTarget: cfg.headway,
    generated: waits.length,
    boarded: boardedWaits.length,
    waiting: pending.length,
    meanWait: avg(waits),
    p95Wait: waits.length > 0 ? waits[Math.ceil(0.95 * waits.length) - 1] : 0,
    meanWaitBoarded: avg(boardedWaits),
    headways: hs.length,
    headwayMean: hMean,
    headwayCv: hMean > 0 ? hSd / hMean : 0,
    bunchedPct: hs.length > 0 ? (100 * hs.filter((h) => h < 0.25 * cfg.headway).length) / hs.length : 0,
    leftBehind: rec.denied.filter(inWin).length,
    cutOff: rec.cut.filter(inWin).length,
    alighted: trips.length,
    meanOnboard: avg(trips),
    strandedPassengers: line.pool.length,
    brokenUnits: line.buses.filter((b) => b.state === 'broken').length,
    maxBlocked: rec.maxBlocked,
    blockedBusSeconds: rec.blockedBusSeconds,
    heldPassengerSeconds: rec.heldPassengerSeconds,
    shortTurns: rec.shortTurns,
    unitHours: sum(line.buses.map((b) => Math.max(0, (b.until ?? line.time) - b.since))) / 3600,
  };
}
