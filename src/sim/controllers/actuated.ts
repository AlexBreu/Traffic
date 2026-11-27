import type { Controller, Signal, SignalCommands } from '../types';
import { groupsOf, phasesOf, zoneOccupied } from '../phases';

/** Longitud de la zona de detección (m): lazo en la línea de alto o cámara que ve a los que se acercan. */
export const DETECTOR_ZONE = [8, 45];

/**
 * Semáforo actuado con extensión de verde. Verde mínimo, extensión por detección, verde máximo si
 * hay llamada en otra fase. Sin llamada contraria, el verde se queda donde está. Al terminar
 * pasa a la siguiente fase con llamada (o a la siguiente a secas si ninguna la tiene).
 * Estado en world.intersection.state: phase, sub (0 verde, 1 amarillo, 2 todo-rojo), timer, gap.
 */
export function createActuated(): Controller {
  return {
    kind: 'actuated',
    decide(world, inter, dt) {
      const st = inter.state;
      const s = world.settings;
      const phases = phasesOf(world.level, s);
      const n = phases.length;
      const zone = DETECTOR_ZONE[s.detector === 0 ? 0 : 1];
      const active = phases[st.phase];
      const call = (i: number) => zoneOccupied(world, phases[i].groups, zone);
      const anyOtherCall = () => phases.some((_, i) => i !== st.phase && call(i));
      st.timer += dt;
      if (st.sub === 0) {
        if (zoneOccupied(world, active.groups, zone)) st.gap = 0;
        else st.gap += dt;
        if (st.timer >= s.minGreen && anyOtherCall() && (st.gap >= s.extension || st.timer >= s.maxGreen)) {
          st.sub = 1;
          st.timer = 0;
        }
      } else if (st.sub === 1) {
        if (st.timer >= s.yellow) {
          st.sub = 2;
          st.timer = 0;
        }
      } else if (st.timer >= s.allRed) {
        let next = (st.phase + 1) % n;
        for (let k = 1; k <= n; k++) {
          const cand = (st.phase + k) % n;
          if (call(cand)) {
            next = cand;
            break;
          }
        }
        st.phase = next;
        st.sub = 0;
        st.timer = 0;
        st.gap = 0;
      }
      const state: Signal = st.sub === 0 ? 'green' : st.sub === 1 ? 'yellow' : 'red';
      const out = {} as SignalCommands;
      for (const g of groupsOf(world.level)) out[g] = 'red';
      for (const g of phases[st.phase].groups) out[g] = state;
      return out;
    },
  };
}
