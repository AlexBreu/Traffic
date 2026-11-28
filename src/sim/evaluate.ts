import { losFromDelay } from './world';
import { createSimulation, runSimulation } from './network';
import { overBudget } from './cost';
import type { Difficulty, LevelJson, Metrics, Settings } from './types';

/**
 * Escenarios de cada dificultad: factores de la demanda. Hobbie evalúa el día normal; Entusiasta y
 * Profesional evalúan también un día de más demanda (un plan que solo sirve para el día promedio
 * no es un buen plan).
 */
export const SCENARIOS: Record<Difficulty, number[]> = {
  hobbie: [1],
  entusiasta: [1, 1.1],
  profesional: [1, 1.2],
};

export interface Evaluation {
  /** Demora media promedio de todas las corridas (escenarios × semillas), en segundos. */
  meanDelay: number;
  /** Eventos de riesgo totales de todas las corridas. */
  conflicts: number;
  /** Menor proporción de vehículos atendidos entre las corridas. */
  served: number;
  los: Metrics['los'];
  /** El plan cuesta más que el presupuesto del nivel. */
  overBudget: boolean;
  runs: Metrics[];
  /** Resultado por escenario, para el informe. */
  byScenario: { scale: number; meanDelay: number; conflicts: number; served: number; maxQueue: number; stops: number; los: Metrics['los'] }[];
}

/** Puntaje de un plan: promedio de corridas deterministas con semillas fijas, en cada escenario. */
export function evaluate(
  level: LevelJson,
  settings: Partial<Settings>,
  seeds: number[] = level.seeds,
  difficulty: Difficulty = 'hobbie',
): Evaluation {
  const byScenario = SCENARIOS[difficulty].map((scale) => {
    const runs = seeds.map((seed) => {
      const sim = createSimulation(level, seed, { ...settings, demandScale: scale });
      runSimulation(sim, level.duration);
      return sim.metrics();
    });
    const meanDelay = runs.reduce((a, m) => a + m.score, 0) / runs.length;
    return {
      scale,
      runs,
      meanDelay,
      conflicts: runs.reduce((a, m) => a + m.conflicts, 0),
      served: Math.min(...runs.map((m) => m.crossed / Math.max(1, m.generated))),
      maxQueue: Math.max(...runs.map((m) => m.maxQueue)),
      stops: Math.round(runs.reduce((a, m) => a + m.stops, 0) / runs.length),
      los: losFromDelay(meanDelay),
    };
  });
  const meanDelay = byScenario.reduce((a, b) => a + b.meanDelay, 0) / byScenario.length;
  return {
    meanDelay,
    conflicts: byScenario.reduce((a, b) => a + b.conflicts, 0),
    served: Math.min(...byScenario.map((b) => b.served)),
    los: losFromDelay(meanDelay),
    overBudget: overBudget(level, settings),
    runs: byScenario.flatMap((b) => b.runs),
    byScenario: byScenario.map(({ runs: _r, ...rest }) => rest),
  };
}

export function starsFor(thresholds: number[], delay: number, conflicts: number, over = false): number {
  const stars = delay <= thresholds[0] ? 3 : delay <= thresholds[1] ? 2 : delay <= thresholds[2] ? 1 : 0;
  // Un plan inseguro (eventos de riesgo) o que se pasa del presupuesto no aprueba el nivel: 0 estrellas.
  return conflicts > 0 || over ? 0 : stars;
}
