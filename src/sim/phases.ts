import { geometryOf, OPPOSITE, type Leg } from './geometry';
import type { Approach, LevelJson, Settings, Vehicle, World } from './types';

export interface PhaseDef {
  groups: string[];
  kind: 'main' | 'left' | 'ped';
  /** Eje al que pertenece: 0 N-S, 1 E-O. */
  axis: 0 | 1;
  /** Clave i18n del nombre de la fase. */
  name: string;
}

export const axisOf = (leg: Leg): 0 | 1 => (leg === 'N' || leg === 'S' ? 0 : 1);

/**
 * Fases activas según el nivel y la configuración. Sin `leftTurns`: las filas de `level.phases`,
 * todas principales. Con `leftTurns`: una fase de flecha izquierda antes de la principal de cada
 * eje que la tenga protegida.
 */
export function phasesOf(level: LevelJson, s: Settings): PhaseDef[] {
  const base = basePhases(level, s);
  // Con fase peatonal exclusiva se agrega al final del ciclo una fase con todos los vehículos en rojo.
  if (level.peds && s.pedMode === 1) base.push({ groups: ['PALL'], kind: 'ped', axis: 0, name: 'phase.ped' });
  return base;
}

/** Duración de la limpieza de una fase: amarillo + todo-rojo (la fase peatonal solo tiene todo-rojo). */
export const clearOf = (kind: PhaseDef['kind'], s: Settings): number => (kind === 'ped' ? s.allRed : s.yellow + s.allRed);

function basePhases(level: LevelJson, s: Settings): PhaseDef[] {
  if (!level.leftTurns) {
    return level.phases.map((groups, i) => ({ groups, kind: 'main', axis: (i === 0 ? 0 : 1) as 0 | 1, name: level.phaseNames?.[i] ?? (i === 0 ? 'phase.ns' : 'phase.ew') }));
  }
  const out: PhaseDef[] = [];
  if (s.leftNS === 1) out.push({ groups: ['NL', 'SL'], kind: 'left', axis: 0, name: 'phase.nsl' });
  out.push({ groups: ['N', 'S'], kind: 'main', axis: 0, name: 'phase.ns' });
  if (s.leftEW === 1) out.push({ groups: ['EL', 'WL'], kind: 'left', axis: 1, name: 'phase.ewl' });
  out.push({ groups: ['E', 'W'], kind: 'main', axis: 1, name: 'phase.ew' });
  return out;
}

/** Todos los grupos semafóricos que puede tener el nivel. */
export function groupsOf(level: LevelJson): string[] {
  const legs = geometryOf(level).legs;
  const g = level.leftTurns ? [...legs, ...legs.map((l) => l + 'L')] : [...legs];
  return level.peds ? [...g, ...legs.map((l) => 'P' + l)] : g;
}

/** Grupo que gobierna a un vehículo: su rama, o la flecha izquierda si ese eje la tiene protegida. */
export function groupOfVehicle(world: World, v: Vehicle): string {
  if (v.move === 'L' && world.level.leftTurns) {
    const protectedLeft = axisOf(v.approach) === 0 ? world.settings.leftNS === 1 : world.settings.leftEW === 1;
    if (protectedLeft) return v.approach + 'L';
  }
  return v.approach;
}

/** Índice de fase de una rama en el plan legado (cruces sin flechas). */
export function phaseIndex(level: LevelJson, a: Approach): number {
  const i = level.phases.findIndex((g) => g.includes(a));
  if (i < 0) throw new Error(`rama ${a} sin fase`);
  return i;
}

/** ¿Hay algún vehículo que aún no cruza dentro de la zona [-zona, 0) de alguno de estos grupos? */
export function zoneOccupied(world: World, groups: readonly string[], zone: number): boolean {
  for (const id of world.geo.laneIds) {
    for (const v of world.lanes[id]) {
      if (!v.crossed && v.x >= -zone && groups.includes(groupOfVehicle(world, v))) return true;
    }
  }
  return false;
}

export { OPPOSITE };

const altCache = new WeakMap<LevelJson, LevelJson>();

/** El nivel que se simula: la base o, con `settings.form` = 1, su forma alternativa (p. ej. la glorieta). */
export function effectiveLevel(level: LevelJson, s: Pick<Settings, 'form'> | Partial<Settings>): LevelJson {
  if (!level.alt || s.form !== 1) return level;
  let eff = altCache.get(level);
  if (!eff) {
    eff = { ...level, ...level.alt, alt: undefined };
    altCache.set(level, eff);
  }
  return eff;
}
