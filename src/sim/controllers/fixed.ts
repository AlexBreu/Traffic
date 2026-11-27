import type { Approach, Controller, SignalCommands, Signal, World } from '../types';
import { phaseIndex } from '../phases';

/** Duración del verde efectivo de cada una de las dos fases, en un periodo dado. */
export function fixedGreens(world: World, time: number): [number, number] {
  const s = world.settings;
  const lost = 2 * (s.yellow + s.allRed);
  const G = s.cycle - lost;
  let split = s.split;
  const periods = world.level.periods;
  if (periods) {
    const cycleStart = Math.floor(time / s.cycle) * s.cycle;
    let i = periods.findIndex((p) => cycleStart < p.until);
    if (i < 0) i = periods.length - 1;
    split = i === 0 ? s.split1 : s.split2;
  }
  return [Math.max(1, (G * split) / 100), Math.max(1, (G * (100 - split)) / 100)];
}

/**
 * Tiempo fijo, dos fases. Dentro de cada fase: verde, amarillo, todo-rojo.
 * Con reparto 50 % equivale al plan simétrico del nivel 1.
 */
export function createFixedTime(): Controller {
  return {
    kind: 'fixed',
    decide(world) {
      const s = world.settings;
      const [g0, g1] = fixedGreens(world, world.time);
      const clear = s.yellow + s.allRed;
      const cycle = g0 + g1 + 2 * clear;
      const t = world.time % cycle;
      const phase = t < g0 + clear ? 0 : 1;
      const local = phase === 0 ? t : t - (g0 + clear);
      const g = phase === 0 ? g0 : g1;
      let state: Signal = 'red';
      if (local < g) state = 'green';
      else if (local < g + s.yellow) state = 'yellow';
      const out = {} as SignalCommands;
      for (const a of ['N', 'E', 'S', 'W'] as Approach[]) {
        out[a] = phaseIndex(world.level, a) === phase ? state : 'red';
      }
      return out;
    },
  };
}
