/**
 * Línea de transporte público en una dimensión (fase 1: solo motor, sin UI).
 * Esqueleto: tipos y firma pública. El motor se escribe después de las pruebas (tests/line.test.ts).
 */

/** Paso fijo de la línea (s). El tiempo se cuenta en pasos enteros, como en `world.ts`. */
export const LINE_DT = 0.5;

export interface LineStop {
  /** Posición a lo largo del circuito (m), 0 ≤ x < length. */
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
  /** Punto del circuito donde la unidad queda descompuesta (m). */
  x: number;
  /** Unidad de relevo: llega `arrive` s después de la avería; el transbordo tarda `transfer` s. */
  relief?: { arrive: number; transfer: number };
  /** Grúa: retira la unidad y despeja el carril `clear` s después de la avería. */
  tow?: { clear: number };
  /** Retorno corto de los que vienen detrás: dan la vuelta en la última parada antes del bloqueo (`turnTime` s). */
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
  headway?: number;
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
  x: number;
}

export interface Line {
  cfg: LineConfig;
  time: number;
  ticks: number;
  buses: LineBus[];
}

/** Valores por defecto (se documentan al escribir el motor). */
export const LINE_DEFAULTS = {} as Pick<LineConfig, 'doorTime' | 'boardTime' | 'alightTime' | 'minGap' | 'arrivals' | 'capacity' | 'speed'>;

type LineInput = Partial<LineConfig> & Pick<LineConfig, 'length' | 'stops' | 'buses'>;

export function lineConfig(_input: LineInput): LineConfig {
  throw new Error('no implementado');
}
/** Tiempo de una vuelta sin perturbaciones (s): C = (L/v + paradas·puertas) / (1 − Σλ·(sube + baja)/N). */
export function nominalCycle(_input: LineInput): number {
  throw new Error('no implementado');
}
export function createLine(_input: LineInput, _seed: number): Line {
  throw new Error('no implementado');
}
export function stepLine(_line: Line): void {
  throw new Error('no implementado');
}
export function runLine(_line: Line, _seconds: number): void {
  throw new Error('no implementado');
}
export function lineMetrics(_line: Line, _from?: number, _to?: number): LineMetrics {
  throw new Error('no implementado');
}
