import type { Controller, Signal, SignalCommands, World } from '../types';
import { groupsOf, phasesOf } from '../phases';

/** Verde efectivo de cada fase para el plan actual (misma longitud que `phasesOf`). */
export function fixedGreens(world: World, time: number): number[] {
  const s = world.settings;
  const phases = phasesOf(world.level, s);
  const clear = s.yellow + s.allRed;
  const lefts = phases.filter((p) => p.kind === 'left').length;
  const G = s.cycle - phases.length * clear - lefts * s.leftGreen;
  let split = s.split;
  const periods = world.level.periods;
  if (periods) {
    const cycleStart = Math.floor(time / s.cycle) * s.cycle;
    let i = periods.findIndex((p) => cycleStart < p.until);
    if (i < 0) i = periods.length - 1;
    split = i === 0 ? s.split1 : s.split2;
  }
  return phases.map((p) => (p.kind === 'left' ? Math.max(1, s.leftGreen) : Math.max(1, (G * (p.axis === 0 ? split : 100 - split)) / 100)));
}

/**
 * Tiempo fijo con 2 a 4 fases. Dentro de cada fase: verde, amarillo, todo-rojo.
 * Con dos fases y reparto 50 % equivale al plan simétrico del nivel 1.
 */
export function createFixedTime(): Controller {
  return {
    kind: 'fixed',
    decide(world) {
      const s = world.settings;
      const phases = phasesOf(world.level, s);
      const greens = fixedGreens(world, world.time);
      const clear = s.yellow + s.allRed;
      const cycle = greens.reduce((a, g) => a + g, 0) + phases.length * clear;
      let t = world.time % cycle;
      let phase = 0;
      while (phase < phases.length - 1 && t >= greens[phase] + clear) {
        t -= greens[phase] + clear;
        phase++;
      }
      let state: Signal = 'red';
      if (t < greens[phase]) state = 'green';
      else if (t < greens[phase] + s.yellow) state = 'yellow';
      const out = {} as SignalCommands;
      for (const g of groupsOf(world.level)) out[g] = 'red';
      for (const g of phases[phase].groups) out[g] = state;
      return out;
    },
  };
}
