import type { Approach, Controller, SignalCommands, Signal } from '../types';
import { phaseIndex, zoneOccupied } from '../phases';

/** Longitud de la zona de detección (m): lazo en la línea de alto o cámara que ve a los que se acercan. */
export const DETECTOR_ZONE = [8, 45];

/**
 * Semáforo actuado de dos fases con extensión de verde.
 * Verde mínimo, extensión por detección, verde máximo si hay llamada en la otra fase.
 * Sin llamada contraria, el verde se queda donde está.
 * Estado en world.intersection.state: phase, sub (0 verde, 1 amarillo, 2 todo-rojo), timer, gap.
 */
export function createActuated(): Controller {
  return {
    kind: 'actuated',
    decide(world, inter, dt) {
      const st = inter.state;
      const s = world.settings;
      const zone = DETECTOR_ZONE[s.detector === 0 ? 0 : 1];
      const active = world.level.phases[st.phase];
      const other = world.level.phases[1 - st.phase];
      st.timer += dt;
      if (st.sub === 0) {
        if (zoneOccupied(world, active, zone)) st.gap = 0;
        else st.gap += dt;
        const call = zoneOccupied(world, other, zone);
        if (st.timer >= s.minGreen && call && (st.gap >= s.extension || st.timer >= s.maxGreen)) {
          st.sub = 1;
          st.timer = 0;
        }
      } else if (st.sub === 1) {
        if (st.timer >= s.yellow) {
          st.sub = 2;
          st.timer = 0;
        }
      } else if (st.timer >= s.allRed) {
        st.phase = 1 - st.phase;
        st.sub = 0;
        st.timer = 0;
        st.gap = 0;
      }
      const state: Signal = st.sub === 0 ? 'green' : st.sub === 1 ? 'yellow' : 'red';
      const out = {} as SignalCommands;
      for (const a of ['N', 'E', 'S', 'W'] as Approach[]) {
        out[a] = phaseIndex(world.level, a) === st.phase ? state : 'red';
      }
      return out;
    },
  };
}
