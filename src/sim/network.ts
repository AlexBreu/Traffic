import { createWorld, getMetrics, injectArrival, step, DT } from './world';
import { losFromDelay } from './world';
import type { LevelJson, Metrics, Settings, World } from './types';

/** Una simulación: un cruce o un corredor de varios cruces conectados. Misma interfaz para la UI y las pruebas. */
export interface Simulation {
  worlds: World[];
  readonly time: number;
  readonly ticks: number;
  step(): void;
  metrics(): Metrics;
}

/**
 * Crea la simulación de un nivel. En un corredor, los vehículos que salen de un cruce por la rama E (u O)
 * aparecen en el cruce vecino al inicio de su rama O (o E): la distancia entre cruces es la de la salida
 * más la de la llegada. Cada cruce usa su propia semilla y su propio desfase de reloj.
 */
export function createSimulation(level: LevelJson, seed: number, settings: Partial<Settings> = {}): Simulation {
  if (!level.network) {
    const w = createWorld(level, seed, settings);
    return {
      worlds: [w],
      get time() {
        return w.time;
      },
      get ticks() {
        return w.ticks;
      },
      step: () => step(w),
      metrics: () => getMetrics(w),
    };
  }
  const n = level.network.count;
  const merged = { ...level.defaults, ...settings };
  const offsets = [0, merged.offset2 ?? 0, merged.offset3 ?? 0];
  const worlds = Array.from({ length: n }, (_, i) => createWorld(level, seed + 1000 * i, { ...settings, nodeOffset: offsets[i] ?? 0 }));
  // Las ramas que reciben vehículos de un cruce vecino no generan llegadas propias.
  worlds.forEach((w, i) => {
    if (i > 0) {
      w.fed.W = true;
      w.nextArrival.W = Infinity;
    }
    if (i < n - 1) {
      w.fed.E = true;
      w.nextArrival.E = Infinity;
    }
  });
  return {
    worlds,
    get time() {
      return worlds[0].time;
    },
    get ticks() {
      return worlds[0].ticks;
    },
    step() {
      worlds.forEach((w, i) => {
        step(w);
        for (const e of w.exits.splice(0)) {
          if (e.leg === 'E' && i < n - 1) injectArrival(worlds[i + 1], 'W', e.t, e.kind);
          else if (e.leg === 'W' && i > 0) injectArrival(worlds[i - 1], 'E', e.t, e.kind);
        }
      });
    },
    metrics: () => combine(worlds),
  };
}

function combine(worlds: World[]): Metrics {
  const ms = worlds.map(getMetrics);
  const sum = ms.reduce((a, m) => a + m.delaySum, 0);
  const cnt = ms.reduce((a, m) => a + m.delayN, 0);
  const meanDelay = cnt > 0 ? sum / cnt : 0;
  const first = ms[0];
  return {
    ...first,
    meanDelay,
    score: meanDelay,
    maxQueue: Math.max(...ms.map((m) => m.maxQueue)),
    queueNow: ms.reduce((a, m) => a + m.queueNow, 0),
    stops: ms.reduce((a, m) => a + m.stops, 0),
    conflicts: ms.reduce((a, m) => a + m.conflicts, 0),
    crossed: ms.reduce((a, m) => a + m.crossed, 0),
    generated: ms.reduce((a, m) => a + m.generated, 0),
    los: losFromDelay(meanDelay),
    throughputPerHour: ms.reduce((a, m) => a + m.throughputPerHour, 0),
    delaySum: sum,
    delayN: cnt,
  };
}

export function runSimulation(sim: Simulation, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) sim.step();
}
