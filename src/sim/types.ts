import type { Geometry } from './geometry';
export type Approach = 'N' | 'E' | 'S' | 'W';
export const APPROACHES: readonly Approach[] = ['N', 'E', 'S', 'W'];
export type VehicleKind = 'car' | 'bus' | 'amb';
export type Signal = 'green' | 'yellow' | 'red';
/** Estado de cada grupo semafórico (una rama, o su flecha izquierda: NL, SL, EL, WL). */
export type SignalCommands = Record<string, Signal>;

export type Difficulty = 'hobbie' | 'entusiasta' | 'profesional';

export interface Period {
  /** Fin del periodo (s). El último periodo se extiende hasta el final de la corrida. */
  until: number;
  demand: Record<Approach, number>;
}

export interface LevelJson {
  id: number;
  /** Prefijo de textos en i18n (levelN.*). */
  i18n: string;
  concept: string;
  intersection: 'cross4';
  /** Duración de la corrida, en segundos simulados. */
  duration: number;
  /** Semillas fijas del reto: el puntaje es el promedio de estas corridas. */
  seeds: number[];
  geometry: { approach: number; box: number; exit: number; /** Ancho de carril (m), 4 por defecto. */ laneWidth?: number };
  /** Ramas del cruce (por defecto las cuatro). Un cruce en T omite una. */
  legs?: Approach[];
  /** Carriles de cada rama, del eje hacia la derecha; cada uno lista los movimientos que admite (L, T, R). Por defecto un carril compartido. */
  layout?: Partial<Record<Approach, string[]>>;
  /** Proporción de vueltas por rama (suman 1). Sin ella, todos van de frente. */
  turns?: Partial<Record<Approach, { L: number; T: number; R: number }>>;
  /** Grupos de ramas que reciben verde juntas, una fila por fase. */
  phases: Approach[][];
  /** Claves i18n de los nombres de las fases de `phases` (por defecto N–S y E–O). */
  phaseNames?: string[];
  /** Habilita las flechas izquierdas (NL, SL, EL, WL) y las fases protegidas según la configuración. */
  leftTurns?: boolean;
  /** Flujo de llegada por rama, veh/h (si no hay `periods`). */
  demand: Record<Approach, number>;
  /** Demanda por periodos (hora pico). Si existe, sustituye a `demand`. */
  periods?: Period[];
  /** Valores iniciales de la configuración para este nivel. */
  defaults: Partial<Settings>;
  /** Controles que ve el jugador, por dificultad. */
  controls: Partial<Record<Difficulty, string[]>>;
  /** Umbrales de demora media (s) para 3, 2 y 1 estrellas, por dificultad. */
  stars: Partial<Record<Difficulty, number[]>>;
  /** Nivel de demostración: enseña un mecanismo y prepara el siguiente nivel. */
  explainer?: boolean;
  /** Peatones: llegadas por hora a cada cruce peatonal (uno por rama), con el mismo factor de demanda. */
  peds?: { demand: Partial<Record<Approach, number>>; periods?: { until: number; demand: Partial<Record<Approach, number>> }[] };
  /** Vehículos especiales: autobuses (flujo por hora) y ambulancias (flujo o instantes exactos). */
  special?: { kind: 'bus' | 'amb'; leg: Approach; perHour?: number; at?: number[] }[];
  /** Parada de autobús: distancia a la línea de alto (m) y tiempo de ascenso y descenso (s). */
  busStop?: { x: number; dwell: number };
  /** Cómo se calcula el puntaje: demora de vehículos (por defecto), por persona, o combinada con la ambulancia. */
  scoring?: 'veh' | 'persons' | 'amb';
  /** Glorieta: radio del carril de circulación (m), ancho del carril (m) y radio de la isla central (m). Sin semáforos. */
  ring?: { r: number; w: number; island: number };
  /** Forma alternativa del cruce (p. ej. glorieta en lugar de semáforo): se aplica cuando `settings.form` = 1. */
  alt?: Partial<LevelJson>;
  /** Corredor: número de cruces iguales en fila (de oeste a este) conectados por las ramas O y E. */
  network?: { count: number };
  /** Presupuesto del nivel (miles de pesos ficticios) y costo de cada opción: costs[control][valor]. */
  budget?: number;
  costs?: Record<string, Record<string, number>>;
  /** Mejor plan encontrado por la búsqueda de `npm run calibrar`, por dificultad (referencia para el informe y las pruebas). */
  optimum?: Partial<Record<Difficulty, { settings: Partial<Settings>; delay: number }>>;
  /** Reglas para el texto "¿Qué pasó?": la primera que se cumple gana. */
  explain: { when?: string; key: string }[];
}

/** Todo lo que el jugador puede configurar. Los controles ocultos conservan su valor por defecto. */
export interface Settings {
  cycle: number;
  /** % del verde efectivo para el eje N-S (reparto de verdes). */
  split: number;
  /** Reparto por periodo (hora pico). */
  split1: number;
  split2: number;
  split3: number;
  yellow: number;
  allRed: number;
  /** Factor de la demanda (1 = la del nivel). Lo fijan los escenarios de cada dificultad; el jugador no lo ve. */
  demandScale: number;
  /** Giro izquierdo de N-S y de E-O: 0 permitido (cede el paso), 1 protegido (flecha propia). */
  leftNS: number;
  leftEW: number;
  /** Verde de cada flecha izquierda (s). */
  leftGreen: number;
  /** Desfase del reloj de cada cruce de un corredor (s): el primero es 0. */
  offset2: number;
  offset3: number;
  /** Desfase propio de este cruce (lo fija la red a partir de offset2 y offset3; el jugador no lo ve). */
  nodeOffset: number;
  /** Forma del cruce cuando el nivel tiene `alt`: 0 la base (semáforo), 1 la alternativa (glorieta). */
  form: number;
  /** Carril exclusivo de autobús (0 compartido, 1 exclusivo) en los carriles marcados con B. */
  busLane: number;
  /** Prioridad al transporte público: 0 apagada, 1 prende; máximo de extensión y de recorte del verde por ciclo (s). */
  tsp: number;
  tspExt: number;
  tspCut: number;
  /** Prioridad a ambulancias (preemption): 0 apagada, 1 encendida. */
  preempt: number;
  /** Peatones: 0 caminan junto con el tráfico paralelo, 1 fase peatonal exclusiva. */
  pedMode: number;
  /** Botón peatonal: 0 la fase peatonal exclusiva ocurre en todos los ciclos; 1 solo si hay peatones esperando. */
  pedButton: number;
  /** Segundos de «caminar» al inicio del verde paralelo (peatones con el tráfico). */
  walk: number;
  /** Verde de la fase peatonal exclusiva (s). */
  pedGreen: number;
  /** 0 = tiempo fijo, 1 = actuado. */
  mode: number;
  /** 0 = lazo (corto), 1 = cámara (largo). */
  detector: number;
  minGreen: number;
  maxGreen: number;
  /** Extensión de verde por cada detección (s). */
  extension: number;
}

export const DEFAULT_SETTINGS: Settings = {
  demandScale: 1,
  cycle: 60,
  split: 50,
  split1: 50,
  split2: 50,
  split3: 50,
  yellow: 3.5,
  allRed: 1,
  leftNS: 0,
  leftEW: 0,
  leftGreen: 8,
  offset2: 0,
  offset3: 0,
  nodeOffset: 0,
  form: 0,
  busLane: 0,
  tsp: 0,
  tspExt: 10,
  tspCut: 12,
  preempt: 0,
  pedButton: 0,
  pedMode: 0,
  walk: 7,
  pedGreen: 14,
  mode: 0,
  detector: 1,
  minGreen: 8,
  maxGreen: 40,
  extension: 3,
};

export interface Vehicle {
  id: number;
  approach: Approach;
  kind: VehicleKind;
  /** Parada de autobús: segundos de espera que le quedan y si ya la hizo. */
  dwellLeft: number;
  stopDone: boolean;
  /** Carril (p. ej. 'N0') y movimiento elegido al llegar. */
  lane: string;
  move: 'L' | 'T' | 'R';
  /** Ya aceptó un hueco para girar a la izquierda: no se detiene a medio cruce. */
  committed: boolean;
  /** Hueco crítico base (s) con el que acepta cruzar frente al tráfico opuesto. */
  tcrit0: number;
  /** Segundos que lleva esperando un hueco con verde. */
  waited: number;
  /** Posición del parachoques delantero respecto a la línea de alto (m). Negativa antes de la línea. */
  x: number;
  /** Posición del paso anterior, para que el render interpole. */
  px: number;
  v: number;
  len: number;
  tGen: number;
  /** Decisión ante un semáforo no verde: aún sin decidir, detenerse o pasar. */
  decision: 'none' | 'stop' | 'go';
  crossed: boolean;
  stopped: boolean;
}

export interface Intersection {
  id: string;
  signals: SignalCommands;
  controller: Controller;
  /** Estado del controlador: vive en el mundo, como el RNG. */
  state: Record<string, number>;
}

export interface Controller {
  readonly kind: string;
  decide(world: World, intersection: Intersection, dt: number): SignalCommands;
}

export interface Stats {
  generated: number;
  crossed: number;
  exited: number;
  sumDelayCrossed: number;
  stops: number;
  maxQueue: number;
  pedCrossed: number;
  sumPedDelay: number;
  /** Peatones que cruzaron con el semáforo en contra (penalizados en su demora). */
  pedRisk: number;
  /** Demora acumulada y cantidad por tipo de vehículo que ya cruzó la línea de alto. */
  kinds: Record<string, { n: number; sum: number }>;
  /** Eventos de riesgo: cruces en rojo y coincidencias de fases distintas dentro de la caja. */
  conflicts: number;
}

export interface World {
  level: LevelJson;
  settings: Settings;
  seed: number;
  rng: { s: number };
  ticks: number;
  time: number;
  nextId: number;
  /** RNG aparte para elegir vueltas y huecos: no toca el flujo de llegadas. */
  moveRng: { s: number };
  gapRng: { s: number };
  geo: Geometry;
  nextArrival: Record<Approach, number>;
  specialRng: { s: number };
  nextSpecial: number[];
  specialIdx: number[];
  pending: Record<string, { t: number; move: 'L' | 'T' | 'R'; kind: VehicleKind }[]>;
  lanes: Record<string, Vehicle[]>;
  /** Pares de vehículos en conflicto activos (para contar eventos nuevos). */
  pairs: Set<string>;
  /** Ramas alimentadas por otro cruce (corredor): no generan llegadas propias. */
  fed: Record<Approach, boolean>;
  /** Vehículos que salieron del cruce (para pasarlos al siguiente en un corredor). */
  exits: { t: number; leg: Approach; kind: VehicleKind }[];
  /** Peatones: RNG propio, espera y cruce por rama, y ventana de «caminar» que fija el controlador. */
  pedRng: { s: number };
  nextPed: Record<Approach, number>;
  peds: Record<Approach, { waiting: { t: number; tol: number }[]; crossing: { start: number; end: number }[] }>;
  pedWindow: Record<Approach, { open: boolean; safeUntil: number }>;
  intersection: Intersection;
  stats: Stats;
}

export interface Metrics {
  time: number;
  /** Demora media por vehículo (s), incluyendo a los que siguen esperando. */
  meanDelay: number;
  maxQueue: number;
  queueNow: number;
  stops: number;
  crossed: number;
  generated: number;
  conflicts: number;
  los: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  throughputPerHour: number;
  /** Demora media de los peatones (s) y puntaje del nivel (demora por persona si hay peatones; si no, la de los vehículos). */
  pedDelay: number;
  /** Suma y cuenta de las demoras (para combinar los cruces de un corredor). */
  delaySum: number;
  delayN: number;
  /** Demora media de autobuses y de ambulancias (0 si no hay). */
  busDelay: number;
  ambDelay: number;
  score: number;
}
