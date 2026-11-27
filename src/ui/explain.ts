/** Elige el texto "¿Qué pasó?" con las reglas del nivel: gana la primera que se cumple. */
export type Vars = Record<string, number>;

const OPS: Record<string, (a: number, b: number) => boolean> = {
  '>=': (a, b) => a >= b,
  '<=': (a, b) => a <= b,
  '==': (a, b) => a === b,
  '>': (a, b) => a > b,
  '<': (a, b) => a < b,
};

export function check(when: string | undefined, vars: Vars): boolean {
  if (!when) return true;
  return when.split(/\s+and\s+/).every((part) => {
    const m = part.trim().match(/^(\w+)\s*(>=|<=|==|>|<)\s*(-?[\d.]+)$/);
    if (!m) throw new Error(`regla inválida: ${part}`);
    const v = vars[m[1]];
    return v !== undefined && OPS[m[2]](v, Number(m[3]));
  });
}

export function pickExplain(rules: { when?: string; key: string }[], vars: Vars): string {
  for (const r of rules) if (check(r.when, vars)) return r.key;
  return rules[rules.length - 1].key;
}
