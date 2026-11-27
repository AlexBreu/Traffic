# Ingeniero de tránsito

Juego web para aprender **Sistemas Inteligentes de Transporte (ITS)** controlando cruces: semáforos de tiempo fijo, actuados, prioridad a emergencias, redes y más. Audiencia: estudiantes de ingeniería y urbanismo. Español primero.

**Estado: maqueta.** Hoy están los hitos M0–M2 de [`docs/SPEC.md`](docs/SPEC.md): nivel 1 (*Tiempo fijo*) jugable en un cruce de 4 ramas, dificultad Hobbie.

Demo: https://alexbreu.github.io/Traffic/

## Cómo se juega

Elige la duración del **ciclo** del semáforo y mira la corrida de 15 minutos simulados. Cuanto menor la demora media por vehículo, más estrellas. Al terminar, el juego explica qué pasó con el nombre técnico real.

## Desarrollo

Requiere Node 20+.

```bash
npm install
npm run dev        # servidor local con recarga
npm test           # pruebas de sim/ (Vitest, sin navegador)
npm run build      # dist/ estático
npm run preview    # sirve dist/
npm run calibrar   # demora media por ciclo, para fijar umbrales de estrellas
```

## Arquitectura

```
src/sim/      simulación pura (sin DOM): createWorld, step, getMetrics, controladores
src/render/   dibuja el estado de sim/ en Canvas 2D
src/ui/       panel, KPIs, gráfica, resultado, progreso (localStorage)
src/levels/   niveles en JSON
src/i18n/     textos (es.json)
tests/        pruebas de sim/
```

La simulación es determinista: paso fijo de 0,1 s, RNG con semilla propia, tiempo contado en pasos enteros. Misma semilla, mismas métricas.

## Próximos hitos

M3 tres dificultades · M4 controladores (actuado, ambulancia, TSP) · M5 tipos de cruce (T, glorieta…) · M6 campaña · M7 retos y modo libre · M8 pulido e idiomas. Detalle y decisiones abiertas en [`docs/SPEC.md`](docs/SPEC.md).

## Licencia

[MIT](LICENSE)
