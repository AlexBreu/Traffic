import es from './es.json';

const dict: Record<string, string> = es;

/** Texto de la interfaz. Todo el texto visible vive en i18n/*.json. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const raw = dict[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
