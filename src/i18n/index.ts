import es from './es.json';

// El neerlandés está archivado en docs/archivo/nl.json hasta que termine el juego; para volver a
// activarlo hay que devolverlo aquí, agregar 'nl' a LOCALES y mantener los textos nuevos en los dos.
export type Locale = 'es';
export const LOCALES: Locale[] = ['es'];
const dicts: Record<Locale, Record<string, string>> = { es };
const NUMBER_LOCALE: Record<Locale, string> = { es: 'es-MX' };
const STORE = 'traffic.locale.v1';

let current: Locale = 'es';

export function getLocale(): Locale {
  return current;
}

export function setLocale(l: Locale): void {
  current = l;
  try {
    localStorage.setItem(STORE, l);
  } catch {
    /* sin almacenamiento */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/** Idioma inicial: ?lang=, luego el guardado, luego el del navegador si es neerlandés, si no español. */
export function initLocale(): Locale {
  let l: string | null = null;
  try {
    l = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(STORE);
  } catch {
    /* sin almacenamiento */
  }
  void l;
  setLocale('es');
  return current;
}

/** Texto de la interfaz. Todo el texto visible vive en i18n/*.json. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const raw = dicts[current][key] ?? dicts.es[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export function fmtNumber(n: number, digits = 1): string {
  return n.toLocaleString(NUMBER_LOCALE[current], { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** ¿Existe esta clave en el idioma actual (o en español)? */
export function hasText(key: string): boolean {
  return key in dicts[current] || key in dicts.es;
}
