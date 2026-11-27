# Ingeniero de tránsito

Juego web para aprender **Sistemas Inteligentes de Transporte (ITS)** controlando cruces: semáforos de tiempo fijo, actuados, prioridad a emergencias, redes y más. Audiencia: estudiantes de ingeniería y urbanismo. Español primero.

**Estado: maqueta.** Ocho niveles; los dos últimos introducen vueltas (giro izquierdo permitido o protegido) y el cruce en T. Capítulo 1 de [`docs/SPEC.md`](docs/SPEC.md) jugable en dificultad Hobbie: seis niveles en un cruce de 4 ramas (tiempo fijo, reparto de verdes, amarillo y todo-rojo, hora pico, semáforo actuado, verde mínimo y máximo), con desbloqueo por estrellas. Español y neerlandés.

Demo: https://alexbreu.github.io/Traffic/

## Cómo se juega

Ajusta el plan del semáforo y mira la corrida de 15 minutos simulados. Cuanto menor la demora media por vehículo (promedio de 5 corridas con semillas fijas) y sin eventos de riesgo, más estrellas. Al terminar, el juego explica qué pasó con el nombre técnico real. Con 1 estrella se abre el siguiente nivel.

## Desarrollo

Requiere Node 20+.

```bash
npm install
npm run dev        # servidor local con recarga
npm test           # pruebas de sim/ (Vitest, sin navegador)
npm run build      # dist/ estático
npm run preview    # sirve dist/
npm run barrido -- 3   # barre los controles de un nivel (demora y eventos de riesgo) para calibrar sus umbrales
```

## Arquitectura

```
src/sim/      simulación pura (sin DOM): createWorld, step, getMetrics, controladores,
              geometry.ts (carriles, trayectorias y conflictos), phases.ts (fases y grupos)
src/render/   dibuja el estado de sim/ en Canvas 2D
src/ui/       panel, KPIs, gráfica, resultado, progreso (localStorage)
src/levels/   niveles en JSON
src/i18n/     textos (es.json, nl.json)
tests/        pruebas de sim/
```

La simulación es determinista: paso fijo de 0,1 s, RNG con semilla propia, tiempo contado en pasos enteros. Misma semilla, mismas métricas.

## Próximos hitos

Dificultades Entusiasta y Profesional · controladores restantes (ambulancia, TSP) · M5 restante (cambios de carril, glorieta, retornos, rampas) · historia, presupuesto e imprevistos · modo ciudad real (OpenStreetMap, antes/después, informe) · M8 pulido e inglés. Detalle y decisiones abiertas en [`docs/SPEC.md`](docs/SPEC.md).

## Licencia

[MIT](LICENSE)
