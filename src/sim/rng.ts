/** RNG con semilla (mulberry32). El estado vive en el mundo, no en una clausura. */
export function nextRandom(rng: { s: number }): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Intervalo exponencial (llegadas de Poisson) para un flujo en veh/h. */
export function exponential(rng: { s: number }, perHour: number): number {
  if (perHour <= 0) return Infinity;
  return -Math.log(1 - nextRandom(rng)) / (perHour / 3600);
}
