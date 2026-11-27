import { createWorld, getMetrics, runFor, losFromDelay } from './world';
import type { LevelJson, Metrics, Settings } from './types';

export interface Evaluation {
  /** Demora media promedio de las corridas con las semillas fijas del nivel (s). */
  meanDelay: number;
  /** Conflictos totales en la caja, sumados en todas las corridas. */
  conflicts: number;
  /** Menor proporción de vehículos atendidos entre las corridas. */
  served: number;
  los: Metrics['los'];
  runs: Metrics[];
}

/** Puntaje de un plan: promedio de varias corridas deterministas. */
export function evaluate(level: LevelJson, settings: Partial<Settings>, seeds: number[] = level.seeds): Evaluation {
  const runs = seeds.map((seed) => {
    const w = createWorld(level, seed, settings);
    runFor(w, level.duration);
    return getMetrics(w);
  });
  const meanDelay = runs.reduce((a, m) => a + m.meanDelay, 0) / runs.length;
  return {
    meanDelay,
    conflicts: runs.reduce((a, m) => a + m.conflicts, 0),
    served: Math.min(...runs.map((m) => m.crossed / Math.max(1, m.generated))),
    los: losFromDelay(meanDelay),
    runs,
  };
}

export function starsFor(thresholds: number[], delay: number, conflicts: number): number {
  const stars = delay <= thresholds[0] ? 3 : delay <= thresholds[1] ? 2 : delay <= thresholds[2] ? 1 : 0;
  // Un plan inseguro (conflictos en el cruce) nunca pasa de una estrella.
  return conflicts > 0 ? Math.min(stars, 1) : stars;
}
