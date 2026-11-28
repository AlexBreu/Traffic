import type { Controller, SignalCommands } from '../types';
import { groupsOf } from '../phases';

/** Sin semáforos (glorieta): todos los grupos en verde; mandan los ceda el paso. */
export function createNone(): Controller {
  return {
    kind: 'none',
    decide(world) {
      const out = {} as SignalCommands;
      for (const g of groupsOf(world.level)) out[g] = 'green';
      return out;
    },
  };
}
