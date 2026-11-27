import type { Approach, LevelJson, Vehicle, World } from './types';

/** Índice de la fase a la que pertenece una rama, según los datos del nivel. */
export function phaseIndex(level: LevelJson, a: Approach): number {
  const i = level.phases.findIndex((g) => g.includes(a));
  if (i < 0) throw new Error(`rama ${a} sin fase`);
  return i;
}

/** ¿Hay algún vehículo que aún no cruza dentro de la zona [-zona, 0) de alguna de estas ramas? */
export function zoneOccupied(world: World, approaches: readonly Approach[], zone: number): boolean {
  for (const a of approaches) {
    for (const v of world.lanes[a] as Vehicle[]) if (!v.crossed && v.x >= -zone) return true;
  }
  return false;
}
