import controls from './controls.json';
import level01 from './level01.json';
import level02 from './level02.json';
import level03 from './level03.json';
import level04 from './level04.json';
import level05 from './level05.json';
import level06 from './level06.json';
import level07 from './level07.json';
import level08 from './level08.json';
import level09 from './level09.json';
import level11 from './level11.json';
import level12 from './level12.json';
import level13 from './level13.json';
import type { LevelJson } from '../sim/types';

export interface ControlDef {
  kind: 'range' | 'choice';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: number[];
  /** Valores que recorre `npm run barrido` para calibrar. */
  grid: number[];
}

export const CONTROLS = controls as Record<string, ControlDef>;

/** Capítulo de cada nivel. El orden de la campaña es el de `LEVELS`; los ids son claves estables del progreso. */
export const LEVEL_CHAPTER: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 11: 3, 12: 4, 13: 4 };

export const LEVELS: LevelJson[] = [level01, level02, level03, level04, level05, level06, level07, level08, level09, level11, level12, level13] as unknown as LevelJson[];

export const CHAPTERS = [1, 2, 3, 4, 5].map((n) => ({ n, levels: LEVELS.filter((l) => LEVEL_CHAPTER[l.id] === n) })).filter((c) => c.levels.length > 0);

/** Posición (desde 1) de un nivel en la campaña. */
export const positionOf = (id: number): number => LEVELS.findIndex((l) => l.id === id) + 1;
