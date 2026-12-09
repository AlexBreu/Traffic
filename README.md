# Ingeniero de tránsito

Juego web para aprender **Sistemas Inteligentes de Transporte (ITS)** controlando cruces. Audiencia: estudiantes de ingeniería y urbanismo. Español.

**Estado: maqueta avanzada.** 14 niveles en cinco capítulos, cada uno en tres dificultades (Hobbie, Entusiasta, Profesional), con historia (ciudad ficticia de Santa Elena), presupuesto, sonido, explicaciones («Aprende») y un informe técnico imprimible en Profesional.

Demo: https://alexbreu.github.io/Traffic/

## Qué se aprende

| Capítulo | Temas |
|---|---|
| 1 · Fundamentos | tiempo fijo y ciclo, reparto de verdes, amarillo y todo-rojo, plan por periodo, semáforo actuado, verde mínimo y máximo |
| 2 · Vueltas y tipos de cruce | giro a la izquierda permitido o protegido, cruce en T, glorieta o semáforo |
| 3 · Peatones y transporte | fase peatonal, cruce escolar (fase a demanda), prioridad al autobús |
| 4 · Emergencias y fallas | ambulancia (preemption), evento masivo |
| 5 · Corredores y redes | onda verde en tres cruces conectados |

Cada nivel se evalúa con **5 semillas fijas** y, en Entusiasta y Profesional, también con un día de más tráfico: el puntaje es el promedio. Un plan con eventos de riesgo o que se pasa del presupuesto no aprueba (0 estrellas); el plan por defecto de cada nivel tampoco aprueba.

## Desarrollo

Requiere Node 20+.

```bash
npm install
npm run dev                  # servidor local con recarga
npm test                     # pruebas (Vitest, sin navegador): sim/, niveles, glorieta, peatones, corredor…
npm run build                # dist/ estático
npm run barrido -- 3         # barre los controles de un nivel (calibración a mano)
npm run calibrar -- 9        # busca el mejor plan de cada dificultad y fija umbrales (escribe en el JSON del nivel)
npm run calibrar-linea -- 17 # lo mismo para los niveles de línea de transporte (17 a 19); --ver no escribe
npm run umbrales -- 9        # recalcula umbrales a partir del mejor plan ya guardado
```

Utilidades para probar en el navegador (parámetros de la URL): `?nivel=N` abre un nivel, `&dif=entusiasta|profesional`, `&t=SEGUNDOS` adelanta la simulación, `&set=cycle:60,form:1` fija valores del plan, `&unlock=1` abre todos los niveles.

## Arquitectura

```
src/sim/      simulación pura (sin DOM): world.ts (vehículos, IDM, vueltas, peatones, glorieta),
              geometry.ts (carriles, trayectorias, conflictos), phases.ts, controllers/ (fijo, actuado,
              prioridad, ninguno), network.ts (corredores), evaluate.ts (escenarios), webster.ts
src/render/   dibuja el estado de sim/ en Canvas 2D a partir de la geometría
src/ui/       menú por capítulos, nivel, KPI, gráfica, informe, progreso (localStorage)
src/levels/   niveles en JSON + controles + orden de campaña
src/i18n/     textos (es.json)
tests/        pruebas; golden.test.ts fija los resultados exactos de cada nivel
docs/         SPEC.md (decisiones y limitaciones) y archivo/ (textos en neerlandés archivados)
```

La simulación es determinista: paso fijo de 0,1 s, RNG con semilla propia (llegadas, vueltas, peatones, vehículos especiales y huecos usan flujos aparte), tiempo contado en pasos enteros. Misma semilla, mismas métricas.

Las decisiones, los supuestos y las **limitaciones conocidas** (por ejemplo, el carril exclusivo de autobús que se retiró porque el modelo lo empeoraba) están en [`docs/SPEC.md`](docs/SPEC.md). Los datos son **ilustrativos**, no de una ciudad real.

## Licencia

[MIT](LICENSE)
