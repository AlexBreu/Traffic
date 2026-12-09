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
import level14 from './level14.json';
import level15 from './level15.json';
import level16 from './level16.json';
import level17 from './level17.json';
import level18 from './level18.json';
import level19 from './level19.json';
import type { LevelJson } from '../sim/types';
import type { LineLevelJson } from '../sim/lineLevel';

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
export const LEVEL_CHAPTER: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 11: 3, 12: 4, 13: 4, 14: 2, 15: 5, 16: 3, 17: 6, 18: 6, 19: 6 };

const ALL: LevelJson[] = [level01, level02, level03, level04, level05, level06, level07, level08, level09, level11, level12, level13, level14, level15, level16] as unknown as LevelJson[];

/** Orden de la campaña: por capítulo y, dentro de cada uno, el orden en que se listan arriba. */
export const LEVELS: LevelJson[] = [...ALL].sort((a, b) => LEVEL_CHAPTER[a.id] - LEVEL_CHAPTER[b.id]);

/**
 * Niveles de línea de transporte (capítulo «Transporte público»). Van aparte de `LEVELS` porque usan
 * otro motor (`sim/line.ts`): `LEVELS` sigue siendo la lista de cruces que recorren las pruebas doradas.
 */
export const LINE_LEVELS: LineLevelJson[] = [level17, level18, level19] as unknown as LineLevelJson[];

export type AnyLevel = LevelJson | LineLevelJson;
export const isLineLevel = (l: AnyLevel): l is LineLevelJson => (l as LineLevelJson).kind === 'line';

/** Campaña completa, en orden: los cruces y después las líneas, por capítulo. De aquí salen el menú y el desbloqueo. */
export const CAMPAIGN: AnyLevel[] = [...LEVELS, ...LINE_LEVELS].sort((a, b) => LEVEL_CHAPTER[a.id] - LEVEL_CHAPTER[b.id]);

export const CHAPTERS = [1, 2, 3, 4, 5, 6].map((n) => ({ n, levels: CAMPAIGN.filter((l) => LEVEL_CHAPTER[l.id] === n) })).filter((c) => c.levels.length > 0);

/** Posición (desde 1) de un nivel en la campaña. */
export const positionOf = (id: number): number => CAMPAIGN.findIndex((l) => l.id === id) + 1;
