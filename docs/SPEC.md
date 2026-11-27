# SPEC: Ingeniero de tránsito

Juego web para enseñar Sistemas Inteligentes de Transporte (ITS) mediante simulación de cruces y redes.

## 1. Visión

- **Audiencia primaria:** estudiantes de ingeniería y urbanismo.
- **Meta:** que miles de personas entiendan control de semáforos, prioridad a emergencias y gestión de redes jugando.
- **Contexto:** ciudades mexicanas (León, Querétaro). Español primero; en y nl después.
- **Tono visual:** mapa de ciudad colorido visto desde arriba + capa de datos de simulador profesional (KPIs, gráficas). Referencia: maqueta "Mapa de ciudad" y "Simulador profesional".

## 2. Principios

1. Sitio estático: sin backend ni base de datos. Progreso en `localStorage`.
2. Pocas dependencias. Canvas 2D, sin motor de juegos.
3. La simulación es pura y determinista (semilla): mismos datos, mismo resultado. Permite pruebas y retos reproducibles.
4. Contenido (niveles, textos) en JSON, separado del código.
5. Nunca inventar datos de ciudades reales: usar datos abiertos verificados o marcar `PENDIENTE`.
6. Hosting y licencia: decisión aplazada (ver sección 13).

## 3. Stack y arranque (Linux limpio)

```bash
sudo apt update && sudo apt install -y git curl build-essential
# instalar Node LTS con fnm o nvm
npm create vite@latest its-game -- --template vanilla-ts
cd its-game && npm i && npm i -D vitest && git init
```

Salida: `npm run build` produce `dist/` estático.

## 4. Arquitectura

```
src/sim/      simulación pura (sin DOM): red, vehículos, controladores, métricas
src/render/   dibuja el estado de sim/ en Canvas
src/ui/       paneles, selector de nivel, configuración por dificultad, reporte
src/levels/   JSON de niveles y retos
src/i18n/     es.json (luego en.json, nl.json)
tests/        pruebas de sim/ con Vitest (headless)
```

- `sim/` expone `createWorld(levelJson, seed)`, `step(world, dt)`, `getMetrics(world)`.
- Paso fijo (p. ej. 0,1 s simulado). El render interpola; la velocidad ×1/×2/×4 solo repite pasos.
- RNG con semilla propia (no `Math.random`).
- Controladores como módulos intercambiables con la misma interfaz: `decide(world, intersection, dt) -> signal commands`.

## 5. Dificultad: tres niveles (el jugador configura según el nivel)

| Nivel | Qué configura | Qué ve |
|---|---|---|
| Hobbie | tiempo fijo o adaptativo, botón peatonal, prioridad a ambulancias (sí/no) | espera media, ambulancia |
| Entusiasta | tipo de detector (lazo/cámara), semáforo actuado (verde mín./máx.), desfases para onda verde, prioridad al transporte público | + cola máxima, paradas, demora por tipo de vehículo |
| Profesional | ciclo, reparto de verdes, desfases, flujo de saturación, tiempos perdidos, coordinación en red | + nivel de servicio (LOS), reporte tipo informe técnico, comparación con Webster |

El mismo nivel de campaña existe en los tres niveles de dificultad; cambia lo que se configura, las métricas y el umbral de victoria.

## 6. Tipos de intersección

Base: 4 ramas con semáforo. Además: cruce en T, retornos, glorieta, cruce con vías de tren, bulevar con laterales y puentes, cruce con carril exclusivo de autobús, cruce con ciclovía y peatones, entronque con incorporación por rampa, giro izquierdo protegido como variante.

## 7. Sistemas y controladores

Tiempo fijo · actuado (detectores) · adaptativo local · prioridad a ambulancias · prioridad al transporte público (TSP) · prioridad ferroviaria · onda verde (desfases) · adaptativo en red · modo falla (intermitente).

## 8. Modos de juego

- **Campaña:** capítulos con orden pedagógico (sección 9).
- **Retos:** niveles sueltos por concepto, con semilla fija y tabla de récords local.
- **Modo libre:** el jugador arma su red (piezas de la sección 6), elige sistemas y corre la simulación.

## 9. Campaña (borrador; el usuario pidió muchos más niveles, ampliar aquí)

**Cap. 1: Fundamentos (4 ramas)**
1. Tiempo fijo: ciclo, verde, demora.
2. Reparto de verdes (splits).
3. Amarillo y todo-rojo: tiempo perdido.
4. Hora pico asimétrica.
5. Detectores y semáforo actuado.
6. Verde mínimo y máximo.

**Cap. 2: Tipos de cruce**
7. Cruce en T.
8. Giro izquierdo permitido vs protegido.
9. Retornos.
10. Glorieta.
11. Glorieta vs semáforo: decidir cuál conviene según el flujo.
12. Entronque con incorporación por rampa.

**Cap. 3: Peatones y transporte**
13. Fase peatonal.
14. Ciclovía.
15. Cruce escolar (demanda por horario).
16. Carril exclusivo de autobús.
17. Prioridad al autobús (TSP).

**Cap. 4: Emergencias y fallas**
18. Ambulancia: prioridad a emergencias.
19. Cruce con ferrocarril: prioridad ferroviaria.
20. Incidente o bloqueo y desvío.
21. Falla de semáforo (intermitente).
22. Evento masivo (salida de estadio).

**Cap. 5: Corredores y redes**
23. Bulevar con laterales.
24. Pasos a desnivel y puentes.
25. Onda verde, 3 cruces.
26. Onda verde bidireccional: el compromiso entre sentidos.
27. Red 2×2 adaptativa.
28. Red con transporte público y emergencias a la vez.
29. Corredor real de León (`PENDIENTE`: investigar datos abiertos).
30. Corredor real de Querétaro (`PENDIENTE`: investigar datos abiertos).

**Plantilla de cada nivel (JSON + texto):** concepto · tipo de cruce · sistemas disponibles por dificultad · demanda (flujos) · meta y métrica · umbral de 1/2/3 estrellas por dificultad · texto "¿Qué pasó?" con el nombre técnico real · datos por verificar.

## 10. Métricas

- Demora media por vehículo (s), cola máxima, número de paradas.
- Demora de ambulancia y de autobús por separado.
- Nivel de servicio por demora de control en cruces con semáforo: A ≤10 s, B 10–20, C 20–35, D 35–55, E 55–80, F >80.
- Nivel profesional: ciclo óptimo de Webster, C₀ = (1,5·L + 5) / (1 − Y), donde L es el tiempo perdido total y Y la suma de las razones de flujo críticas. El juego compara el plan del jugador con ese valor.
- Valores por defecto ajustables: flujo de saturación ≈ 1800 veh/h/carril.

## 11. UI y accesibilidad

- Español primero; todo el texto vive en `i18n/`.
- Contraste de texto ≥ 4,5:1, botones reales, foco visible, tamaño táctil ≥ 44 px, usable en teléfono.
- Colores que deben distinguirse también difieren en luminosidad.

## 12. Hitos y criterios de aceptación

| Hito | Entrega | Aceptación |
|---|---|---|
| M0 | Repo, Vite, Vitest, build | `npm run build` y `npm test` pasan |
| M1 | `sim/` con 1 cruce de 4 ramas, semilla | Misma semilla = mismas métricas (test) |
| M2 | `render/` + nivel 1 jugable | Se ve y se juega en navegador |
| M3 | Tres dificultades: configuración y métricas | Cada nivel muestra solo sus controles |
| M4 | Controladores: fijo, actuado, ambulancia, TSP | Test: actuado ≤ demora de fijo en demanda asimétrica |
| M5 | Tipos de cruce, uno por PR, empezando por T y glorieta | Cada tipo con su test de conflictos |
| M6 | Marco de campaña + progreso en localStorage | Niveles cargados desde JSON |
| M7 | Retos y modo libre | Semilla fija y exportar/importar red |
| M8 | Pulido, i18n en/nl, hosting | Pendiente de decisión |

## 13. Decisiones abiertas

- Dónde se publica (Neocities, servidor propio, GitHub Pages o dominio propio).
- Licencia y si el código es abierto.
- Idiomas además de es (en, nl).
- Fuente de datos para niveles de ciudades reales.
- Cantidad final de niveles y cómo se desbloquean.

### Decisiones tomadas (2026-11-27)

- **Repo:** `AlexBreu/Traffic`, público.
- **Licencia:** MIT. El código es abierto.
- **Hosting:** GitHub Pages, publicado con una GitHub Action (`.github/workflows/pages.yml`). Decidido por ahora; dominio propio queda para M8.
- **Idiomas:** `es` y `nl` (neerlandés). `en` queda para M8. La traducción al neerlandés la hizo Claude con terminología de tránsito (geeltijd, groentijd, verliestijd, voertuigafhankelijke regeling) y **necesita revisión de un hablante nativo**.

### Ambigüedades anotadas (no se adivinó, se tomó la opción mínima)

- **Dificultad Hobbie vs. nivel 1:** la tabla de la sección 5 dice que Hobbie configura "tiempo fijo o adaptativo, botón peatonal, prioridad a ambulancias", pero el nivel 1 enseña tiempo fijo (ciclo y verde). En la maqueta, Hobbie en el nivel 1 solo configura el **ciclo** (reparto 50/50); el resto de controles llega con sus niveles.
- **Reparto de verdes en el nivel 1:** el SPEC lo enseña en el nivel 2, así que el nivel 1 usa reparto igual.
- **Parada:** la maqueta cuenta una parada por vehículo (a quien tuvo que detenerse antes de la línea), no cada arranque y frenado dentro de la cola.
- **Demora media:** incluye a los vehículos que siguen esperando al terminar la corrida, para que un ciclo saturado no parezca bueno por haber atendido a pocos.
- **Demanda y umbrales de los niveles:** todos son datos **de ejemplo** de un cruce genérico (no de una ciudad real). Cada nivel guarda su demanda y sus umbrales de estrellas en su JSON, calibrados con `npm run barrido -- <nivel>`. Regla: si un barrido no muestra un óptimo interior claro, se cambia la **demanda**, no los umbrales.
- **Puntaje:** promedio de **5 corridas con semillas fijas** (1 a 5), no de una sola; la semilla 1 es la que se ve en el mapa. Con una sola semilla el ruido era tan grande como el efecto que se enseña.
- **Seguridad en el puntaje:** un *evento de riesgo* es cruzar la línea con el semáforo en rojo o coincidir vehículos de fases distintas dentro de la caja. Cualquiera deja el nivel en **0 estrellas** (no aprueba, no desbloquea el siguiente).
- **Amarillo (nivel 3):** el conductor decide frenar o pasar con 1 s de percepción-reacción y 3,05 m/s² (criterio de ITE). Con eso el amarillo seguro sale ≈ 3,3 s a 50 km/h, como en la fórmula real. Este cambio movió a propósito el valor dorado del test.
- **Nivel 5 es una demostración** (`explainer: true`): enseña cómo decide el actuado con un panel en vivo (verde contra mínimo/máximo, hueco contra extensión, llamada de la otra fase) y prepara el nivel 6; el mismo panel aparece en el 6. Para aprobar hay que pasar a Actuado.
- **Los valores por defecto de cada nivel no aprueban (0 estrellas)**, para que no se pueda pasar sin tocar nada; hay un test. Los valores exactos de los seis niveles están fijados en `tests/golden.test.ts`.
- **Dificultades:** el JSON de cada nivel ya admite `controls` y `stars` por dificultad, pero solo **Hobbie** es jugable (seis niveles). Entusiasta y Profesional llegan después; Profesional necesita reconciliar Webster (L = 8 s da ≈ 44 s) con el óptimo medido en la simulación (60–80 s) antes de mostrar esa comparación.
- **Modelo de seguimiento:** IDM con parámetros por defecto razonables (`src/sim/world.ts`, objeto `CAR`); el flujo de saturación resulta cercano a 1800 veh/h/carril (hay prueba).
- **Un solo carril por rama y solo movimientos de frente** en M1/M2; giros llegan con los tipos de cruce (M5).

### Entrevista de producto (2026-11-27)

- **Prioridades:** que se sienta juego, profundidad técnica y pulido visual (en ese orden de reparto, las tres).
- **Estilo:** mezcla por dificultad. Hobbie colorido y simple; Profesional con capas técnicas (diagramas espacio-tiempo, mapas de calor) sobre el mismo mapa.
- **Carriles:** varios carriles, con carriles exclusivos de vuelta, cambios de carril y bahías. Implica que `sim/` se modele como **red de enlaces y carriles** y no como ramas fijas. **Estado:** en la etapa 1 solo se hizo la parte barata (fases como datos del nivel en `level.phases`, estado del controlador dentro del mundo, ramas direccionadas por id). La geometría multicarril y las vueltas se modelan en la etapa 2, con requisitos concretos; hacerlo antes habría sido diseñar a ciegas.
- **Público:** jugadores sueltos **y** aulas (retos con semilla, informe exportable).
- **Gancho:** historia de ingeniero (cada capítulo es un problema con nombre), presupuesto y mejoras (se gastan estrellas/dinero en detectores, cámaras, carriles, prioridad), e imprevistos en vivo (ambulancia, falla, choque, evento).
- **Audio:** efectos y música suave, con botón de silencio y sin autoplay.
- **Orden de trabajo tras el nivel 2:** campaña del capítulo 1 completa (niveles 1 a 6); después vueltas y multicarril.

### Modo ciudad real (Querétaro, León)

Cada reto es **un cruce o una vialidad** que se puede **mejorar y probar con alternativas**, y que se **conecta a la red** de la ciudad. Meta de uso: presentar un plan de renovación con fundamentos clave.

- **Rigor:** *ilustrativo con geometría real*. Geometría desde OpenStreetMap (licencia ODbL: se debe citar la fuente). La demanda (aforos) es **estimada y se marca `ESTIMADO`** hasta que haya conteos verificados. El modelo queda listo para recibir aforos reales; no se presenta como estudio.
- **Datos:** solo públicos (portales abiertos, INEGI, OpenStreetMap, estudios publicados). Nada de datos inventados: lo que falte se marca `PENDIENTE`.
- **Cruces candidatos:** los propone el agente a partir de fuentes documentadas y el usuario elige.
- **Entregables:** comparación **antes y después** con las mismas semillas y métricas; **informe exportable** con supuestos, fuentes y fundamento (Webster, HCM); **recorrido de la red** donde cada cruce es un nodo que se desbloquea y se conecta con sus vecinos.

### Hoja de ruta propuesta

1. **Campaña del cap. 1:** marco de niveles y desbloqueo (M6 ligero), niveles 2 a 6 y controlador actuado (M3/M4 parcial). La simulación se pasa a red de carriles desde el principio.
2. **Vueltas y multicarril (M5):** derecha, izquierda permitida y protegida, carriles de vuelta; T, glorieta.
3. **Juego:** historia, presupuesto, imprevistos, sonido, tutorial.
4. **Ciudad real:** importador de OSM, editor de calles, antes/después, informe, mapa de red.

## 14. Reglas para el agente

1. Un hito a la vez; commits pequeños y descriptivos.
2. Probar `sim/` con Vitest antes de dibujar nada.
3. No agregar dependencias sin necesidad; justificar cada una.
4. Nada de datos inventados de ciudades reales.
5. Si algo del spec es ambiguo, anotarlo en la sección 13 en vez de adivinar.
