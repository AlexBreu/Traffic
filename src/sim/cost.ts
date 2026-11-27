import { DEFAULT_SETTINGS, type LevelJson, type Settings } from './types';

/**
 * Costo de un plan (miles de pesos, ficticios): suma el costo de cada opción elegida en `level.costs`.
 * El detector solo cuesta si el control es actuado (sin actuado no hay nada que detectar).
 */
export function planCost(level: LevelJson, settings: Partial<Settings>): number {
  const s = { ...DEFAULT_SETTINGS, ...level.defaults, ...settings } as unknown as Record<string, number>;
  let total = 0;
  for (const [control, byValue] of Object.entries(level.costs ?? {})) {
    if (control === 'detector' && s.mode !== 1) continue;
    total += byValue[String(s[control])] ?? 0;
  }
  return total;
}

export const overBudget = (level: LevelJson, settings: Partial<Settings>): boolean =>
  level.budget !== undefined && planCost(level, settings) > level.budget;
