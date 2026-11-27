import { AXIS, type Approach, type Controller, type SignalCommands, type Signal } from '../types';

export interface FixedPlan {
  cycle: number;
  yellow: number;
  allRed: number;
}

/**
 * Tiempo fijo, dos fases (N-S, E-O) con reparto igual.
 * Dentro de cada medio ciclo: verde, amarillo, todo-rojo.
 */
export function createFixedTime(plan: FixedPlan): Controller {
  const half = plan.cycle / 2;
  const green = Math.max(1, half - plan.yellow - plan.allRed);
  return {
    kind: 'fixed',
    decide(world) {
      const t = world.time % plan.cycle;
      const phase = t < half ? 0 : 1;
      const local = t - phase * half;
      let state: Signal = 'red';
      if (local < green) state = 'green';
      else if (local < green + plan.yellow) state = 'yellow';
      const out = {} as SignalCommands;
      for (const a of ['N', 'E', 'S', 'W'] as Approach[]) {
        out[a] = AXIS[a] === phase ? state : 'red';
      }
      return out;
    },
  };
}

export function greenTime(plan: FixedPlan): number {
  return Math.max(1, plan.cycle / 2 - plan.yellow - plan.allRed);
}
