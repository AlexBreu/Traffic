import controls from './controls.json';
import level01 from './level01.json';
import level02 from './level02.json';
import level03 from './level03.json';
import level04 from './level04.json';
import level05 from './level05.json';
import level06 from './level06.json';
import level07 from './level07.json';
import level08 from './level08.json';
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

export const LEVELS: LevelJson[] = [level01, level02, level03, level04, level05, level06, level07, level08] as unknown as LevelJson[];
