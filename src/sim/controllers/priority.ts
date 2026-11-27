import { groupOfVehicle, type PhaseDef } from '../phases';
import type { World } from '../types';

export interface PriorityRequest {
  /** Índice de la fase que atiende al vehículo y tiempo estimado (s) en que llega a la línea de alto. */
  phase: number;
  kind: 'amb' | 'bus';
  eta: number;
}

/**
 * Detecta al vehículo con prioridad más cercano a su línea de alto: la ambulancia (si la preemption
 * está encendida) manda sobre el autobús (si la prioridad al transporte está encendida).
 */
export function priorityRequest(world: World, phases: PhaseDef[]): PriorityRequest | null {
  const s = world.settings;
  let best: PriorityRequest | null = null;
  for (const id of world.geo.laneIds) {
    for (const v of world.lanes[id]) {
      if (v.crossed) continue;
      const amb = v.kind === 'amb' && s.preempt === 1 && v.x > -110;
      const bus = v.kind === 'bus' && s.tsp === 1 && v.x > -75 && v.x < -6;
      if (!amb && !bus) continue;
      const group = groupOfVehicle(world, v);
      const phase = phases.findIndex((p) => p.groups.includes(group));
      if (phase < 0) continue;
      const eta = -v.x / Math.max(v.v, 4);
      const kind = amb ? 'amb' : 'bus';
      if (!best || (kind === 'amb' && best.kind !== 'amb') || (kind === best.kind && eta < best.eta)) best = { phase, kind, eta };
    }
  }
  return best;
}
