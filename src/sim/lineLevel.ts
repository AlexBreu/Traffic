/**
 * Niveles del capítulo «Transporte público»: adaptan el motor de línea (`line.ts`) al formato de la
 * campaña (plan del jugador, escenarios por dificultad, puntaje, presupuesto y estrellas).
 *
 * Decisiones, supuestos y calibración: docs/SPEC.md §13, «Capítulo Transporte público (fase 2a)».
 */
import { SCENARIOS } from './evaluate';
import { createLine, lineMetrics, nominalCycle, stepLine, LINE_DEFAULTS, LINE_DT, type Line, type LineConfig, type LineMetrics } from './line';
import type { Difficulty } from './types';

/** Lo que el jugador puede configurar en una línea. Los controles ocultos conservan su valor por defecto. */
export interface LinePlan {
  /** Unidades en servicio. */
  buses: number;
  /** Retención en las paradas de control: 0 apagada, 1 encendida. */
  hold: number;
  /** Holgura de la retención: el umbral es `slack` × intervalo programado. */
  slack: number;
  /** Una de cada `holdEvery` paradas es de control. */
  holdEvery: number;
  /** Tope del tiempo de parada (s); 0 = sin tope. */
  maxDwell: number;
  /** Respuestas al incidente (combinables): grúa 0 no / 1 normal / 2 urgente; relevo y retorno corto 0/1. */
  tow: number;
  relief: number;
  shortTurn: number;
  /** Factor de la demanda (1 = la del nivel). Lo fijan los escenarios; el jugador no lo ve. */
  demandScale: number;
}

export const DEFAULT_LINE_PLAN: LinePlan = { buses: 6, hold: 0, slack: 1.2, holdEvery: 3, maxDwell: 0, tow: 0, relief: 0, shortTurn: 0, demandScale: 1 };

export interface LineLevelJson {
  id: number;
  i18n: string;
  kind: 'line';
  concept: string;
  /** Duración de la corrida (s simulados). */
  duration: number;
  seeds: number[];
  /** Línea genérica (ciudad ficticia): paradas equidistantes con la misma demanda. Nada es dato de una ciudad real. */
  line: {
    length: number;
    stops: number;
    /** Pasajeros por minuto en cada parada. */
    demand: number;
    /** Fracción de los que van a bordo que baja en cada parada. */
    alight: number;
    speed?: number;
    capacity?: number;
  };
  /**
   * Avería: instante, punto y tiempos de cada respuesta (s desde la avería). Todos son SUPUESTOS del
   * nivel, no datos de ninguna ciudad. `towClear[1]` es la grúa normal y `towClear[2]` la urgente.
   */
  incident?: { t0: number; x: number; towClear: Record<string, number>; reliefArrive: number; transfer: number; turnTime: number };
  /**
   * Puntaje (s por pasajero; menos es mejor):
   * - `cost`: espera media + costo operativo repartido entre los pasajeros (`unitWeight` pasajero·hora por unidad·hora).
   * - `trip`: espera media + tiempo medio a bordo.
   * - `incident`: espera media + tiempo de los pasajeros varados repartido entre todos.
   */
  scoring: 'cost' | 'trip' | 'incident';
  unitWeight?: number;
  defaults: Partial<LinePlan>;
  controls: Partial<Record<Difficulty, string[]>>;
  stars: Partial<Record<Difficulty, number[]>>;
  /** Presupuesto (miles de pesos ficticios): uno para todas las dificultades o uno por dificultad. */
  budget?: number | Partial<Record<Difficulty, number>>;
  costs?: Record<string, Record<string, number>>;
  /** Multiplicadores propios de los umbrales (3★, 2★, 1★) sobre el mejor plan; por defecto, los de `calibrar-linea`. */
  starMult?: number[];
  optimum?: Partial<Record<Difficulty, { settings: Partial<LinePlan>; delay: number }>>;
  explain: { when?: string; key: string }[];
}

export const linePlanOf = (level: LineLevelJson, plan: Partial<LinePlan> = {}): LinePlan => ({ ...DEFAULT_LINE_PLAN, ...level.defaults, ...plan });

type LineInput = Parameters<typeof createLine>[0];

/**
 * Configuración del motor para un plan. El intervalo programado y el umbral de retención salen de la
 * demanda del día NORMAL y no cambian con el escenario: el plan se fija antes de saber cómo viene el día.
 */
export function lineInputOf(level: LineLevelJson, plan: LinePlan): LineInput {
  const { length, stops: n, demand, alight, speed, capacity } = level.line;
  const mk = (scale: number) => Array.from({ length: n }, (_, i) => ({ x: (i * length) / n, demand: demand * scale, alight, control: i % plan.holdEvery === 0 }));
  const base: LineInput = { length, stops: mk(1), buses: plan.buses, speed: speed ?? LINE_DEFAULTS.speed, capacity: capacity ?? LINE_DEFAULTS.capacity };
  const nominal = nominalCycle(base);
  // Si la flota no da abasto ni en régimen regular, se programa con el doble de la vuelta sin pasajeros.
  const free = length / base.speed! + n * LINE_DEFAULTS.doorTime;
  const headway = (Number.isFinite(nominal) ? nominal : 2 * free) / plan.buses;
  const input: LineInput = { ...base, stops: mk(plan.demandScale), headway };
  if (plan.hold === 1) input.hold = { headway: plan.slack * headway };
  if (plan.maxDwell > 0) input.maxDwell = plan.maxDwell;
  if (level.incident) {
    const inc = level.incident;
    input.incident = { t0: inc.t0, x: inc.x };
    if (plan.tow > 0) input.incident.tow = { clear: inc.towClear[String(plan.tow)] };
    if (plan.relief === 1) input.incident.relief = { arrive: inc.reliefArrive, transfer: inc.transfer };
    if (plan.shortTurn === 1) input.incident.shortTurn = { turnTime: inc.turnTime };
  }
  return input;
}

export interface LineLevelMetrics extends LineMetrics {
  time: number;
  /** Puntaje del nivel (s por pasajero). */
  score: number;
  /** Tiempo acumulado de pasajeros varados en el punto de la avería (pasajero·s). */
  strandedSeconds: number;
  /** Pasajeros varados en este momento. */
  strandedNow: number;
}

export interface LineSim {
  level: LineLevelJson;
  plan: LinePlan;
  line: Line;
  cfg: LineConfig;
  readonly time: number;
  readonly ticks: number;
  step(): void;
  metrics(): LineLevelMetrics;
}

export function lineScore(level: LineLevelJson, m: LineMetrics, strandedSeconds: number): number {
  const pax = Math.max(1, m.generated);
  if (level.scoring === 'cost') return m.meanWait + ((level.unitWeight ?? 0) * m.unitHours * 3600) / pax;
  if (level.scoring === 'trip') return m.meanWait + m.meanOnboard;
  return m.meanWait + strandedSeconds / pax;
}

/** Una corrida del nivel con un plan. Determinista: misma semilla y mismo plan, mismo resultado. */
export function createLineSim(level: LineLevelJson, seed: number, plan: Partial<LinePlan> = {}): LineSim {
  const full = linePlanOf(level, plan);
  const line = createLine(lineInputOf(level, full), seed);
  let strandedSeconds = 0;
  return {
    level,
    plan: full,
    line,
    cfg: line.cfg,
    get time() {
      return line.time;
    },
    get ticks() {
      return line.ticks;
    },
    step() {
      stepLine(line);
      strandedSeconds += line.pool.length * LINE_DT;
    },
    metrics() {
      const m = lineMetrics(line);
      return { ...m, time: line.time, score: lineScore(level, m, strandedSeconds), strandedSeconds, strandedNow: line.pool.length };
    },
  };
}

export function linePlanCost(level: LineLevelJson, plan: Partial<LinePlan>): number {
  const full = linePlanOf(level, plan) as unknown as Record<string, number>;
  let cost = 0;
  for (const [id, table] of Object.entries(level.costs ?? {})) cost += table[String(full[id])] ?? 0;
  return cost;
}

export function lineBudget(level: LineLevelJson, difficulty: Difficulty): number | undefined {
  return typeof level.budget === 'object' ? level.budget[difficulty] : level.budget;
}

export interface LineScenario {
  scale: number;
  score: number;
  meanWait: number;
  p95Wait: number;
  /** Intervalo medio observado entre salidas (s). */
  headwayMean: number;
  headwayCv: number;
  bunchedPct: number;
  meanOnboard: number;
  leftBehind: number;
  cutOff: number;
  /** Pasajeros que siguen varados al terminar (suma de las corridas). */
  stranded: number;
  /** Minutos-pasajero varados, promedio por corrida. */
  strandedMinutes: number;
  unitHours: number;
  /** Sin resolver al terminar (suma de las corridas): pasajeros varados más unidades descompuestas que siguen en el carril. */
  unresolved: number;
}

export interface LineEvaluation extends Omit<LineScenario, 'scale'> {
  overBudget: boolean;
  cost: number;
  runs: LineLevelMetrics[];
  byScenario: LineScenario[];
}

/** Puntaje de un plan: promedio de corridas deterministas con semillas fijas, en cada escenario de la dificultad. */
export function evaluateLine(level: LineLevelJson, plan: Partial<LinePlan> = {}, seeds: number[] = level.seeds, difficulty: Difficulty = 'hobbie'): LineEvaluation {
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const summary = (runs: LineLevelMetrics[]) => ({
    score: avg(runs.map((m) => m.score)),
    meanWait: avg(runs.map((m) => m.meanWait)),
    p95Wait: avg(runs.map((m) => m.p95Wait)),
    headwayMean: avg(runs.map((m) => m.headwayMean)),
    headwayCv: avg(runs.map((m) => m.headwayCv)),
    bunchedPct: avg(runs.map((m) => m.bunchedPct)),
    meanOnboard: avg(runs.map((m) => m.meanOnboard)),
    leftBehind: avg(runs.map((m) => m.leftBehind)),
    cutOff: avg(runs.map((m) => m.cutOff)),
    stranded: runs.reduce((a, m) => a + m.strandedPassengers, 0),
    strandedMinutes: avg(runs.map((m) => m.strandedSeconds / 60)),
    unitHours: avg(runs.map((m) => m.unitHours)),
    unresolved: runs.reduce((a, m) => a + m.strandedPassengers + m.brokenUnits, 0),
  });
  const scen = SCENARIOS[difficulty].map((scale) => {
    const runs = seeds.map((seed) => {
      const sim = createLineSim(level, seed, { ...plan, demandScale: scale });
      const n = Math.round(level.duration / LINE_DT);
      for (let i = 0; i < n; i++) sim.step();
      return sim.metrics();
    });
    return { scale, runs, ...summary(runs) };
  });
  const all = scen.flatMap((s) => s.runs);
  const total = summary(all);
  const cost = linePlanCost(level, plan);
  const budget = lineBudget(level, difficulty);
  return {
    ...total,
    // Como en los cruces: el puntaje es el promedio de los escenarios (cada uno, promedio de sus semillas).
    score: avg(scen.map((s) => s.score)),
    overBudget: budget !== undefined && cost > budget,
    cost,
    runs: all,
    byScenario: scen.map(({ runs: _r, ...rest }) => rest),
  };
}
