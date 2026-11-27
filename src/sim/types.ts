export type Approach = 'N' | 'E' | 'S' | 'W';
export const APPROACHES: readonly Approach[] = ['N', 'E', 'S', 'W'];
export type Signal = 'green' | 'yellow' | 'red';
export type SignalCommands = Record<Approach, Signal>;

/** Eje al que pertenece cada rama: N-S y E-O no pueden tener verde a la vez. */
export const AXIS: Record<Approach, 0 | 1> = { N: 0, S: 0, E: 1, W: 1 };

export interface LevelJson {
  id: number;
  /** Clave de texto en i18n (levelN.*). */
  i18n: string;
  concept: string;
  intersection: 'cross4';
  /** Duración de la corrida, en segundos simulados. */
  duration: number;
  geometry: { approach: number; box: number; exit: number };
  /** Flujo de llegada por rama, veh/h. */
  demand: Record<Approach, number>;
  signal: { yellow: number; allRed: number };
  default: { cycle: number };
  controls: Record<string, string[]>;
  /** Umbrales de demora media (s) para 3, 2 y 1 estrellas, por dificultad. */
  stars: Record<string, number[]>;
  /** Semilla fija del reto: mismos datos, mismo resultado. */
  seed: number;
}

export interface Settings {
  /** Ciclo del plan de tiempo fijo, en segundos. */
  cycle: number;
}

export interface Vehicle {
  id: number;
  approach: Approach;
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
}

export interface World {
  level: LevelJson;
  settings: Settings;
  seed: number;
  rng: { s: number };
  ticks: number;
  time: number;
  nextId: number;
  nextArrival: Record<Approach, number>;
  pending: Record<Approach, number[]>;
  lanes: Record<Approach, Vehicle[]>;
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
  los: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  throughputPerHour: number;
}
