/** Progreso en localStorage (sin backend). */
const KEY = 'traffic.progress.v1';

export interface Best {
  stars: number;
  delay: number;
  /** Solo en resultados guardados con la maqueta del nivel 1. */
  cycle?: number;
}
type Store = Record<string, Best>;

function read(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store;
  } catch {
    return {};
  }
}

export function getBest(level: number, difficulty: string): Best | undefined {
  return read()[`${level}:${difficulty}`];
}

export function saveBest(level: number, difficulty: string, b: Best): Best {
  const store = read();
  const k = `${level}:${difficulty}`;
  const prev = store[k];
  if (!prev || b.stars > prev.stars || (b.stars === prev.stars && b.delay < prev.delay)) {
    store[k] = b;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* sin almacenamiento: se juega igual */
    }
    return b;
  }
  return prev;
}
