import { geometryOf, type Leg } from '../geometry';
import type { Controller, Signal, SignalCommands, World } from '../types';
import { axisOf, clearOf, groupsOf, phasesOf } from '../phases';
import { priorityRequest } from './priority';

/** Verde efectivo de cada fase para el plan actual (misma longitud que `phasesOf`). */
export function fixedGreens(world: World, time: number): number[] {
  const s = world.settings;
  const phases = phasesOf(world.level, s);
  const clear = s.yellow + s.allRed;
  const lefts = phases.filter((p) => p.kind === 'left').length;
  const peds = phases.filter((p) => p.kind === 'ped').length;
  // Sin fase peatonal la cuenta es la de siempre (los valores dorados no cambian).
  const lost = peds === 0 ? phases.length * clear : (phases.length - peds) * clear + peds * s.allRed;
  const G = s.cycle - lost - lefts * s.leftGreen - peds * s.pedGreen;
  let split = s.split;
  const periods = world.level.periods;
  if (periods) {
    const cycleStart = Math.floor(time / s.cycle) * s.cycle;
    let i = periods.findIndex((p) => cycleStart < p.until);
    if (i < 0) i = periods.length - 1;
    split = i === 0 ? s.split1 : i === 1 ? s.split2 : s.split3;
  }
  return phases.map((p) =>
    p.kind === 'left'
      ? Math.max(1, s.leftGreen)
      : p.kind === 'ped'
        ? Math.max(1, s.pedGreen)
        : Math.max(1, (G * (p.axis === 0 ? split : 100 - split)) / 100),
  );
}

/**
 * Tiempo fijo con 2 a 5 fases. Dentro de cada fase: verde, amarillo, todo-rojo (la fase peatonal exclusiva
 * solo tiene verde y todo-rojo). Con dos fases y reparto 50 % equivale al plan simétrico del nivel 1.
 */
export function createFixedTime(): Controller {
  return {
    kind: 'fixed',
    decide(world, inter, dt) {
      const s = world.settings;
      const st = inter.state;
      const phases = phasesOf(world.level, s);
      const greens = fixedGreens(world, world.time);
      const hasPed = phases.some((p) => p.kind === 'ped');
      const clear = s.yellow + s.allRed;
      const clears = phases.map((p) => clearOf(p.kind, s));
      const cycle = hasPed
        ? greens.reduce((a, g, i) => a + g + clears[i], 0)
        : greens.reduce((a, g) => a + g, 0) + phases.length * clear;
      // Posición en el ciclo. El reloj efectivo puede adelantarse o detenerse (st.shift) para dar prioridad;
      // sin prioridad st.shift = 0 y el plan es exactamente el de tiempo fijo.
      const locate = (clock: number) => {
        let tt = clock % cycle;
        let ph = 0;
        while (ph < phases.length - 1 && tt >= greens[ph] + clears[ph]) {
          tt -= greens[ph] + clears[ph];
          ph++;
        }
        return { ph, tt };
      };
      let { ph: phase, tt: t } = locate(world.time + st.shift);
      // Botón peatonal: sin peatones esperando, la fase peatonal exclusiva se salta completa.
      if (hasPed && s.pedButton === 1 && phases[phase].kind === 'ped' && t < 2 * dt) {
        const waiting = world.geo.legs.some((l) => world.peds[l].waiting.length > 0);
        if (!waiting) {
          st.shift += greens[phase] + clears[phase] - t;
          ({ ph: phase, tt: t } = locate(world.time + st.shift));
        }
      }
      if (s.tsp === 1 || s.preempt === 1) {
        const idx = Math.floor((world.time + st.shift) / cycle);
        if (idx !== st.cycleIdx) {
          st.cycleIdx = idx;
          st.extUsed = 0;
          st.cutUsed = 0;
        }
        const req = priorityRequest(world, phases);
        if (req) {
          const capExt = req.kind === 'amb' ? 25 : s.tspExt;
          const capCut = req.kind === 'amb' ? 40 : s.tspCut;
          const green = t < greens[phase];
          if (phase === req.phase) {
            // Extensión: se detiene el reloj mientras el vehículo con prioridad no alcance a llegar.
            if (green && greens[phase] - t < req.eta + 2 && st.extUsed < capExt) {
              st.shift -= dt;
              st.extUsed += dt;
            }
          } else if (green && t >= s.minGreen && st.cutUsed < capCut) {
            // Verde anticipado: se termina el verde actual (el amarillo y el todo-rojo se respetan).
            const jump = Math.min(greens[phase] - t, capCut - st.cutUsed);
            st.shift += jump;
            st.cutUsed += jump;
            ({ ph: phase, tt: t } = locate(world.time + st.shift));
          }
        }
      }
      const isPed = phases[phase].kind === 'ped';
      let state: Signal = 'red';
      if (t < greens[phase]) state = 'green';
      else if (!isPed && t < greens[phase] + s.yellow) state = 'yellow';
      const out = {} as SignalCommands;
      for (const g of groupsOf(world.level)) out[g] = 'red';
      if (!isPed) for (const g of phases[phase].groups) out[g] = state;
      if (world.level.peds) setPedSignals(world, phases, phase, t, greens[phase], clears[phase], isPed, out);
      return out;
    },
  };
}

/** Señales y ventanas de «caminar»: con el tráfico paralelo (las ramas del otro eje) o en la fase exclusiva. */
function setPedSignals(
  world: World,
  phases: ReturnType<typeof phasesOf>,
  phase: number,
  t: number,
  green: number,
  clear: number,
  isPed: boolean,
  out: SignalCommands,
): void {
  const s = world.settings;
  const geo = geometryOf(world.level);
  const end = world.time + (green + clear - t);
  for (const leg of geo.legs as Leg[]) {
    let state: Signal = 'red';
    if (isPed) state = t < green ? 'green' : 'red';
    else if (phases[phase].kind === 'main' && s.pedMode === 0) {
      const parallel = phases[phase].groups.some((g) => g.length === 1 && axisOf(g as Leg) !== axisOf(leg));
      if (parallel) state = t < s.walk ? 'green' : t < green + s.yellow ? 'yellow' : 'red';
    }
    out['P' + leg] = state;
    world.pedWindow[leg] = { open: state === 'green', safeUntil: end };
  }
}
