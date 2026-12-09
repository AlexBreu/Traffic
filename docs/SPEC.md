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
- **Idiomas:** solo `es` (2026-11-27: el neerlandés se **quitó del juego** hasta que termine; sus textos están archivados en `docs/archivo/nl.json` y se revisarán con un hablante nativo al reactivarlo). `en` queda para M8. **Nota:** los textos nuevos ya no se traducen; al reactivar `nl` habrá que traducir lo que se agregó después del archivo. La traducción al neerlandés la hizo Claude con terminología de tránsito (geeltijd, groentijd, verliestijd, voertuigafhankelijke regeling) y **necesita revisión de un hablante nativo**.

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
2. **Vueltas y multicarril (M5):** *hecho*: derecha, izquierda permitida y protegida, carriles por movimiento, cruce en T. *Falta:* cambios de carril, bahías con longitud, glorieta, retornos, rampas.
3. **Juego:** historia, presupuesto, imprevistos, sonido, tutorial.
4. **Ciudad real:** importador de OSM, editor de calles, antes/después, informe, mapa de red.

### Etapa 2: vueltas, carriles y cruce en T (2026-11-27)

**Incluye:** vueltas a la derecha y a la izquierda desde cualquier rama; carriles dedicados y compartidos por movimiento (con 1 a 3 carriles por rama); izquierda **permitida** (cede el paso) y **protegida** (flecha propia, fases de 2 a 4); riesgo por pares de movimientos que se cruzan; nivel 7 (giro izquierdo) y nivel 8 (cruce en T).

**No incluye todavía:** cambios de carril, **longitud limitada de las bahías de espera** (una bahía de vuelta tiene el largo de toda la rama, así que nunca se desborda), glorietas, retornos, rampas, carril de autobús, peatones y ciclovías. Las flechas protegidas solo existen en cruces de cuatro ramas y el controlador actuado aún no maneja fases de flecha izquierda.

**Orden de niveles (ambigüedad anotada):** el borrador del SPEC pone el cruce en T como nivel 7 y el giro izquierdo como 8. Se invirtió: el nivel 7 es el giro izquierdo (introduce las vueltas en un cruce de cuatro ramas) y el 8 es el cruce en T (reutiliza ese motor).

**Modelo (`src/sim/geometry.ts`, `src/sim/world.ts`):**
- Cada vehículo tiene un carril (`N0`, `N1`…) y un movimiento (`L`, `T`, `R`) elegido al llegar con un **RNG aparte**: las llegadas no cambian al agregar vueltas (hay test).
- Una trayectoria por carril y movimiento: recta o curva cuadrática. La tabla de conflictos sale de la geometría (dos trayectorias que pasan a menos de 2,2 m), no de reglas escritas a mano.
- La salida de cada movimiento usa su propio carril de la rama de destino: izquierda al carril más cercano al eje, derecha al más exterior, de frente al mismo número de carril.
- **Izquierda permitida:** el conductor acepta cruzar si el hueco hasta el tráfico opuesto que cruza su trayectoria supera lo que tarda en despejar la zona de conflicto más un margen que depende de su hueco crítico (3,2 a 5,2 s). La impaciencia baja ese hueco 0,05 s por cada segundo que espera un hueco **con verde** (no el verde mismo), con piso de 1,4 s: con poco tráfico opuesto casi no hay riesgo, con mucho aparece. El primero de la fila puede despejar con el amarillo y no cuenta como cruce en rojo.
- **Quien gira** frena para la curva (6 m/s izquierda, 4,5 m/s derecha) y por eso solo pasa el amarillo si llega a la línea en 2,5 s; con rojo, si aún puede detenerse, se detiene. Esto evita falsos cruces en rojo, no es un ajuste a un resultado.
- **Riesgo (M5):** par de vehículos de carriles distintos, ambos en movimiento y dentro de la zona de conflicto de sus trayectorias; o cruzar la línea con el semáforo **de su propio grupo** en rojo. Un plan con riesgo no aprueba el nivel.
- Parámetros de calibración (`CAR` en `world.ts`): se fijaron para que el nivel 7 tenga una decisión real por eje, no para dar un resultado: proteger N–S gana (36,5 s) y proteger ambos pierde (42,3 s); con poco tráfico gana permitido (test).
- **Los valores dorados de los niveles 1 a 6 no cambiaron** con todo este trabajo.

**Cruce en T (nivel 8):** ramas O, E y S. Desde O: de frente y derecha; desde E: de frente e izquierda (cede el paso al frente opuesto); desde la lateral S: izquierda y derecha, que salen juntas porque no se cruzan. Dos fases, principal y lateral. La izquierda de la principal siempre es permitida (sin flecha).

### Dificultades Entusiasta y Profesional (2026-11-27)

- **Los 8 niveles existen en las tres dificultades.** Cada nivel guarda en su JSON los controles (`controls`), los umbrales de estrellas (`stars`) y el mejor plan hallado (`optimum`) de cada una; los controles de una dificultad incluyen a los de la anterior (hay test).
- **Escenarios:** Hobbie evalúa un día normal; Entusiasta, normal y +10 % de tráfico; Profesional, normal y +20 %. El puntaje es el promedio de todas las corridas (escenarios × 5 semillas). Un plan que solo sirve para el día promedio no aprueba.
- **Umbrales:** Entusiasta 3★/2★/1★ = 1,12 / 1,35 / 1,8 veces el mejor plan hallado; Profesional 1,05 / 1,2 / 1,5. La 1★ se acota por debajo de la demora del plan por defecto: **el plan por defecto nunca aprueba** (test). Se generan con `npm run calibrar -- <nivel>` (búsqueda por coordenadas desde dos arranques) y `npm run umbrales -- <nivel>` (recalcula umbrales sin buscar). El «mejor plan hallado» es el óptimo **local** de esa búsqueda, no un óptimo global demostrado; el informe lo llama así.
- **Webster (`src/sim/webster.ts`):** C₀ = (1,5·L + 5)/(1 − Y) con flujo de saturación 1800 veh/h/carril, tiempo perdido por fase = amarillo + todo-rojo + 2 s de arranque − 2 s de extensión del amarillo. Se muestra siempre con sus supuestos. **Reconciliación pendiente de la nota anterior:** en el nivel 1 Webster da ≈ 47 s y la simulación tiene una zona plana entre 50 y 100 s; son compatibles (Webster cae al borde bajo de esa zona) pero no iguales, y el informe no los presenta como equivalentes. Para planes actuados Webster solo es referencia.
- **Informe técnico (Profesional):** plan, supuestos, tabla de Webster (y, verde de Webster, verde del plan, grado de saturación x), resultados por escenario, comparación con el mejor plan hallado y una página imprimible (Imprimir → Guardar como PDF).
- **Aprende:** cada nivel trae «qué es», «para qué sirve» y «cómo se calcula»; cada control trae su «para qué sirve».
- **Progreso:** se guarda por nivel y dificultad (`<nivel>:<dificultad>`); abrir el siguiente nivel exige 1★ en cualquier dificultad del anterior.

### Capa de juego y peatones (2026-11-27)

- **Historia:** ciudad ficticia **Santa Elena** y directora de Movilidad **Inés Valdez** (ficticia). Cada nivel trae su misión; al terminar, la directora reacciona (0★, riesgo, presupuesto, 1★, 2★, 3★). Ninguna calle, cifra ni cruce es de una ciudad real.
- **Presupuesto:** los niveles pueden tener `budget` y `costs` (miles de pesos ficticios). Un plan que lo excede da 0★ (como un plan con riesgo). Hoy solo el nivel 7 lo usa (una flecha protegida cuesta 20 de 30); en 5 y 6 se probó y no aportaba una decisión, así que se quitó.
- **Sonido:** WebAudio generado en el navegador (sin archivos): efectos (cambio de luz, bocinazo con evento de riesgo, arpegio al terminar) y música suave; botones de efectos y de música (guardados), sin autoplay (el audio se crea con el primer clic).
- **Orden de la campaña:** el de `LEVELS` en `src/levels/index.ts`, agrupado por capítulo (`LEVEL_CHAPTER`). Los ids son claves estables del progreso y **no** son la posición: así se pueden insertar niveles sin perder el progreso.
- **Peatones (nivel 9):** cada rama tiene un cruce peatonal con llegadas de Poisson (RNG propio). Modo «con el tráfico»: caminan durante los primeros `walk` segundos del verde de las ramas del otro eje y empiezan a cruzar solo si terminan antes de que acabe esa fase; los vehículos que salen por esa rama esperan a que el paso quede libre (los que giran se detienen incluso dentro de la caja, y eso genera riesgo). Modo exclusivo: fase aparte con todos los vehículos en rojo (`pedGreen`). Quien espera más de 60 a 100 s cruza por su cuenta: se penaliza su demora con 45 s y se cuenta como «peatón imprudente», pero **no** deja el nivel en 0★ porque depende de una tolerancia aleatoria. El puntaje de estos niveles es la **demora por persona** con 1,4 personas por vehículo (supuesto declarado).
- **Nivel 9 sin giros a la izquierda:** con ellos, el carril compartido generaba riesgo por sí mismo (no por los peatones) y no había plan seguro; se dejó solo derecha y frente.
- **Limitación conocida:** en el nivel 9 el modo exclusivo es siempre el único seguro; el modo «con el tráfico» siempre deja algún evento de riesgo por vehículos atravesados. La decisión entre ambos queda dominada por la seguridad, no por la demora.

### Vehículos especiales, prioridad y eventos (2026-11-27)

- **Tipos de vehículo** (`KIND` en `world.ts`): coche (4,5 m, 1,4 personas), autobús (12 m, 12 m/s, 1,1 m/s², 30 personas) y ambulancia (6 m, 19 m/s). Llegan con un RNG propio (`level.special`: flujo por hora o instantes exactos) y no alteran las llegadas de coches. Los autobuses paran en su parada (`level.busStop`) el tiempo de ascenso y descenso, y bloquean a quien viene detrás en el mismo carril.
- **Puntaje:** `level.scoring` = `veh` (demora de vehículos, por defecto), `persons` (demora por persona, ponderando 1,4 / 30 / 1 y peatones) o `amb` (demora de vehículos + 2 × demora de ambulancias).
- **Prioridad semafórica (`controllers/priority.ts`, `fixed.ts`):** el reloj efectivo del controlador puede **detenerse** (extensión del verde) o **adelantarse** (se termina el verde actual después de su verde mínimo: verde anticipado), con topes por ciclo. El amarillo y el todo-rojo **nunca** se saltan (hay test de que dos ejes no están en verde a la vez). Autobús: detección a 6 a 75 m de la línea; topes `tspExt` y `tspCut` ajustables. Ambulancia (preemption): detección a 110 m; topes fijos de 25 s y 40 s.
- **Nivel 11 (prioridad al autobús):** con TSP encendido baja la demora del autobús y el puntaje por persona; topes altos (extensión 20, recorte 24) empeoran al resto y el puntaje total: hay un óptimo interior. **Nivel 12 (ambulancia):** con preemption la demora de la ambulancia baja de ≈ 28 a ≈ 10 s. **Nivel 13 (evento masivo):** tres periodos de demanda con un reparto para cada uno; presupuesto de 50 (un controlador actuado cuesta 40).
- **Limitación conocida — carril exclusivo de autobús (no incluido):** se probó como nivel y se **retiró**: con una sola parada por carril, los autobuses del carril exclusivo se estorban entre sí (no hay bahías de varias plazas ni adelantamiento) y su demora sube en todas las demandas probadas; el modelo enseñaría lo contrario de la práctica. Necesita bahías con varias plazas y cambios de carril. El ajuste `busLane` y el carril marcado `B` quedaron en el motor sin uso.
- **«Imprevistos en vivo»:** las ambulancias llegan en instantes fijos de la corrida, y el jugador responde con el plan (preemption, ciclo), no con clics durante la corrida; así la corrida sigue siendo determinista y reproducible. Un control en vivo con registro de acciones queda pendiente.

### Glorieta y corredor de cruces conectados (2026-11-27)

- **Glorieta (nivel 14, «Glorieta o semáforo»):** `level.alt` define una forma alternativa del cruce que se activa con el control `form`. La glorieta (`level.ring`: radio del carril, ancho, isla) tiene trayectorias por el anillo en sentido antihorario (derecha ≈ 90°, de frente ≈ 180°, izquierda ≈ 270°), sin semáforos (`controllers/none.ts`) y entrada con cede el paso. Quien va primero en su fila decide si entra: compara el tiempo en que llegaría al punto de incorporación con el de quien ya circula **o ya aceptó entrar**, exige un hueco crítico (3,6 s de referencia, que baja con la espera hasta un mínimo de 0,3 s de holgura, nunca negativa) y no entra si el anillo está atascado justo delante. Dentro del anillo los vehículos se siguen en el espacio (el más cercano por delante y en el mismo sentido), aunque vengan de carriles distintos. Velocidad máxima 7 m/s.
- **Lo que enseña y lo que no:** con 400 veh/h por rama la glorieta casi no hace esperar (≈ 18 s con la distribución de turnos del nivel) y el semáforo de 3 carriles con flechas ronda 30 s; a partir de ≈ 450 la glorieta se degrada y colapsa (hay una corriente dominante que «captura» el anillo, como en las glorietas reales desbalanceadas). Por eso en Profesional (día pico +20 %) el semáforo bien afinado gana. **No** se cuentan «entradas forzadas» como evento de riesgo: en una glorieta no hay choques graves a ángulo recto, y contarlas como riesgo dependía del azar. El costo de una glorieta saturada es la demora.
- **Limitaciones de la glorieta:** un solo carril de circulación y de entrada (sin glorietas de dos carriles), una sola isla, sin peatones ni bicicletas, y la geometría de cada entrada es recta (sin deflexión). La capacidad resultante no se calibró contra la fórmula HCM; el nivel la cita en «Aprende» pero la simulación no la usa.
- **Corredor (nivel 15, «Onda verde: tres cruces»):** `level.network.count` cruces iguales en fila, conectados por las ramas O y E (`sim/network.ts`, interfaz común `Simulation` para un cruce o un corredor). Un vehículo que sale de un cruce por el este (u oeste) aparece al inicio de la rama contraria del vecino en ese mismo instante: la distancia entre cruces es la de la salida (80 m) más la de la llegada (150 m) más la caja, ≈ 240 m ≈ 17 s a 13,9 m/s. Cada cruce usa su propia semilla y su desfase de reloj (`offset2`, `offset3`, aplicados como `state.shift`, el mismo mecanismo de la prioridad semafórica). La demora del corredor es la media sobre todos los pasos por cruce (cada vehículo cuenta una vez por cruce que atraviesa).
- **Limitaciones del corredor:** el pelotón no se dispersa en el tramo (todos viajan a la misma velocidad libre; en la realidad el pelotón se abre con la distancia), los vehículos no giran hacia otro cruce (las ramas N y S solo reciben llegadas propias) y no hay red 2×2 ni adaptativa en red todavía.

### Cruce escolar (2026-11-27)

- **Nivel 16:** la demanda de peatones tiene periodos (`level.peds.periods`): dos ventanas de 2 min (entrada y salida) con 1 400 personas/h por cruce y 120 el resto. El control `pedButton` activa la **fase peatonal a demanda**: si al empezar la fase exclusiva no hay peatones esperando, se salta completa (mismo mecanismo de reloj desplazable que la prioridad semafórica). Con botón baja la demora por persona (≈ 21,7 → 19,8 s) y desaparece el riesgo de vehículos atravesados.
- **Margen estrecho:** la mejora es de ≈ 10 %, así que los umbrales de estrellas quedan juntos. En Profesional el mejor plan hallado no usa fase exclusiva (peatones con el tráfico, sin botón): con 120 personas/h fuera de los picos y giros solo a la derecha, la fase exclusiva cuesta más de lo que ahorra en esa combinación. No se forzó el resultado.
- **Ciclovía (no incluida):** habría sido una variante del mecanismo de peatones con otra velocidad y otro cruce; no se hizo.

### Línea de transporte (fase 1) (2026-12-09)

Solo motor y pruebas (`src/sim/line.ts`, `tests/line.test.ts`); **sin UI, sin render y sin niveles todavía** (llegaron en la fase 2a, más abajo). Es un módulo aparte: no toca `world.ts` ni los valores dorados. Prepara el capítulo «Transporte público» (`docs/investigacion-queretaro.md`, Parte 3).

**Modelo**
- **Circuito** cerrado de longitud `length` (m) con paradas en orden; N unidades circulan en un sentido por la misma vía y **no se adelantan** (separación mínima `minGap`; una parada atiende una unidad a la vez). Velocidad de crucero constante; paran en todas las paradas. Paso fijo `LINE_DT` = 0,5 s y tiempo en pasos enteros.
- **Pasajeros:** llegadas de Poisson por parada (`demand`, pasajeros/min) con **un RNG por parada** derivado de la semilla: las llegadas son idénticas con cualquier flota o control (hay prueba), así que las comparaciones son pareadas. Suben por orden de llegada. En cada parada baja la fracción `alight` de los que van a bordo, de forma determinista (los más antiguos primero, con arrastre de la fracción).
- **Tiempo de parada** = `doorTime` + `alightTime` × los que bajan + `boardTime` × los que suben (primero bajan, luego suben; quien llega durante la parada también sube). De aquí sale el amontonamiento: no hay ninguna regla que lo provoque.
- **Ciclo nominal** (`nominalCycle`): C = (L/v + paradas × puertas) / (1 − Σλ·(sube + baja)/N). El **intervalo programado** es C/N si el nivel no da otro; con él se reparten las unidades al inicio (a intervalos iguales en tiempo) y se mide el amontonamiento.
- **Controles:** (a) retención `hold.headway` en las paradas `control`: la unidad no sale hasta que pase ese tiempo desde la salida de la de adelante, con puertas abiertas; (b) tope de tiempo de parada `maxDwell`: pasado el tope no sube nadie más; (c) número de unidades `buses`.
- **Incidente** (`incident`): la primera unidad que pasa por `x` desde `t0` queda descompuesta y bloquea el carril. Las respuestas son **opciones combinables**, no excluyentes: `tow` (la grúa despeja a los `clear` s), `relief` (unidad de relevo a los `arrive` s, transbordo de `transfer` s), `shortTurn` (los de atrás dan la vuelta en `turnTime` s). Sin ninguna: sin respuesta.
- **Métricas** (`lineMetrics`, con ventana de tiempo opcional): espera media y p95 (de la llegada a subir; **incluye a quienes siguen esperando**, como la demora de vehículos), CV de los intervalos entre salidas de una misma parada, % de intervalos < 25 % del programado, pasajeros que no cupieron (únicos), los que dejó el tope de parada, tiempo medio a bordo, pasajeros varados, unidades descompuestas en el carril, máximo de unidades detenidas detrás de otra, pasajero·s retenidos y costo operativo (unidades × horas).

**Supuestos (todos editables por nivel; ninguno es dato de Querétaro ni de otra ciudad)**
- `doorTime` 4 s: SUPUESTO; cae en el rango de 2 a 5 s de los apuntes del IIT Delhi (Kumar, 2024; [28] de la investigación, confianza media) e incluye lo que se pierde al frenar y arrancar, que no se simula. `boardTime` 3 s y `alightTime` 2 s por pasajero: SUPUESTO **sin fuente verificada**. El TCQSM no se pudo abrir: no se le atribuye ninguna cifra.
- Velocidad 7 m/s, capacidad 80, `minGap` 15 m, transbordo 60 s: SUPUESTOS. Los tiempos de grúa y de relevo son parámetros de cada nivel o prueba, no datos.

**Ambigüedades anotadas**
- **N, velocidad e intervalo programado sobredeterminan la línea.** Mandan N y la velocidad (el intervalo real es ciclo/N); el intervalo programado solo fija el despacho inicial y el umbral de amontonamiento.
- **«Se descompone en t0 en la posición x»:** se avería la primera unidad que pasa por x a partir de t0 (no se elige cuál).
- **Unidad de relevo:** leída literal, rescata a los pasajeros y suma una unidad, pero **no despeja el carril** (eso lo hace la grúa). En un circuito sin adelantamiento también termina detenida detrás de la descompuesta. Entra justo delante de la descompuesta y cuenta en el costo desde la avería.
- **Grúa sin relevo:** los pasajeros de la unidad retirada esperan en el punto y los recoge la siguiente unidad que pasa (mismo tiempo de transbordo).
- **Retorno corto en un circuito:** se supone que el circuito es una ruta de ida y vuelta por la misma calle, así que x y L − x quedan uno frente al otro; la unidad da la vuelta en la parada más cercana antes del bloqueo cuyo punto de enfrente queda después de él. Como no hay destinos, quienes van a bordo siguen en la unidad: el daño del retorno se ve solo en las paradas que se quedan sin servicio.
- **Costo:** la unidad descompuesta deja de contar cuando la grúa se la lleva.

**Qué enseña**
- Con operación regular la espera es H/2 y baja con más unidades (a más costo).
- La espera real es (H/2)(1 + CV²): la irregularidad cuesta aunque el intervalo medio sea el mismo.
- El amontonamiento aparece solo, sin perturbación externa, y más unidades sin regulación no lo arreglan.
- La retención regulariza, pero solo con holgura, y la holgura hace más lento el viaje.
- Un tope de parada demasiado corto deja gente abajo; una avería sin despejar detiene toda la línea; el relevo atiende a los varados y la grúa libera la vía.

**Qué NO enseña / limitaciones**
- **Sin elección de ruta ni destinos:** los pasajeros no eligen, no desisten y no tienen destino (solo una fracción que baja por parada).
- **Sin interacción con semáforos ni con el tráfico:** velocidad constante; no usa `world.ts` (ni TSP, ni carril confinado, ni colas).
- **Sin adelantamiento y una sola plaza por parada:** las unidades amontonadas no se rebasan ni abren puertas a la vez, así que el amontonamiento es **más severo que en la calle** (aquí toda la flota acaba en un solo pelotón).
- **Sin datos calibrados de Querétaro:** la línea de las pruebas es genérica (6 km, 12 paradas, 1 pasajero/min por parada). Nada de esto se puede presentar como la T01, la R301 ni como el protocolo de la AMEQ.
- Solo circuito (falta la línea de ida y vuelta con terminales y tiempo de regulación), sin saltar paradas ni exprés, sin troncal-alimentadoras ni transbordos entre líneas, sin estaciones de varias puertas, sin aceleración, y la retención es solo por intervalo hacia adelante (no por horario ni la de Daganzo/Xuan).

**Resultados de las pruebas** (18 pruebas; línea genérica de 6 km, 12 paradas, 6 unidades a 8 m/s, 1 pasajero/min por parada, 25 % baja en cada parada; semillas 1 a 5 salvo indicación)
1. *Sin variabilidad:* H = 133 s exactos, CV = 0, espera 66,9 s con llegadas regulares y 66,0 s con Poisson (H/2 = 66,5).
2. *Espera con intervalos irregulares* (capacidad amplia, 3 h): espera medida / (H/2)(1 + CV²) = 1,05 contando a quienes siguen esperando y 0,97 solo con quienes subieron (tolerancia declarada: 10 %), con CV medio de 2,4.
3. *Amontonamiento:* sin control el CV pasa de 1,23 (hora 1) a 2,08 (hora 3) y 67 % de los intervalos quedan amontonados; espera media 637 s frente a los ≈ 80 s de H/2. Con retención (umbral = H, una de cada tres paradas): CV 0,22 → 0,40, 0 % amontonados, espera 88 s.
4. *Incidente* a los 30 min en una corrida de 2 h (semillas 1 a 3, sobre la línea **regulada**: retención a 1,2 × H en una de cada tres paradas): sin incidente 78 s de espera y ninguna unidad detenida; sin respuesta ≈ 1 640 s, la unidad sigue en el carril, 10 a 15 pasajeros varados y las otras cinco detenidas detrás; grúa a los 5 / 15 / 30 min: ≈ 200 / 390 / 630 s (monótono; 1 / 4 / 5 unidades llegan a detenerse); relevo a los 5 min: ≈ 1 230 s y ningún varado, pero el carril sigue bloqueado; relevo a los 5 min + grúa a los 15: ≈ 120 s; retorno corto solo: ≈ 245 s y ninguna unidad detenida, pero la descompuesta y sus pasajeros siguen ahí; retorno corto + grúa a los 30 min: ≈ 155 s.
5. *Determinismo:* misma semilla, mismas métricas. 6. *Un autobús sin demanda:* cero pasajeros y un paso por vuelta (798 s).

**Hallazgos que no cuadraron con lo esperado (se corrigió la prueba, no los parámetros)**
- **Más unidades sin regulación no dan menos espera a las 2 h.** La primera versión de la prueba falló (semilla 1: 8 unidades 432 s, 4 unidades 367 s). En la primera media hora sí se cumple; después el amontonamiento se come la flota. Con retención con holgura la espera sí baja con la flota: 139 / 77 / 55 s con 4 / 6 / 8 unidades. Ambas cosas tienen prueba.
- **La línea sin control se amontona sola en ≈ 1 h**, sin perturbación, hasta dejar gente abajo con capacidad 80. Es coherente con la teoría (inestable), pero la velocidad del colapso depende de los supuestos de subir/bajar y de que no hay adelantamiento: **no está calibrada**.
- **Retención sin holgura no aguanta:** con umbral = H el CV vuelve a crecer (hasta ≈ 1 en 6 h en una de cada tres paradas); con 0,8 × H la línea se amontona igual; con 1,2 × H queda en CV ≈ 0,05, con intervalo medio de 192 s en vez de 160 s y más tiempo a bordo (370 s frente a 347 s con umbral = H). Es un resultado de este modelo; no reproduce ni valida el método de Xuan et al. que cita la investigación.
- **Tope de parada de 8 s:** con esta demanda es insuficiente (caben ≈ 1,3 pasajeros por parada y llegan ≈ 2,7): deja 1 351 pasajeros abajo y la espera se dispara. El tope sirve como límite de carga solo si es mayor que la demanda media por parada; el nivel tendrá que mostrar ese borde.
- **Con retención la espera queda por debajo de H/2 del intervalo observado.** Con 6 unidades y umbral 1,2 × H el intervalo medio entre salidas es 192 s (H/2 = 96 s) y la espera medida es 77 a 80 s, ≈ 20 % menos. No es un error de la fórmula sino de definición: durante la retención las puertas siguen abiertas, la espera termina al subir y los intervalos se miden entre salidas. Por eso (H/2)(1 + CV²) **solo está verificada sin retención**. Duda abierta para los niveles: retener con puertas cerradas, o medir los intervalos entre llegadas.
- **Un relevo más tardío no siempre da más espera** (≈ 1 060 s a los 20 min frente a ≈ 1 230 s a los 5 min, en la línea regulada): como no despeja el carril, solo cambia cuándo entra la unidad extra. Lo que sí empeora al tardar es el tiempo a bordo de los varados (hay prueba).
- **Las pruebas del incidente corren sobre la línea regulada.** La primera versión las corría sin regular y la comprobación de «cinco unidades detenidas» no probaba nada: sin avería la línea amontonada ya llegaba a cinco. Sin regular los sentidos son los mismos (sin incidente 290 a 440 s; sin respuesta ≈ 1 800 s; grúa a los 5 / 15 / 30 min ≈ 550 / 630 / 810 s), pero con el efecto mezclado con el amontonamiento.

### Material educativo con fuentes (2026-12-09)

- **Qué hay:** la tarjeta «Aprende» de los 15 niveles suma «En la práctica», «Y en México», «Lo que este juego simplifica» y una lista «Fuentes». El contenido sale de `docs/fuentes-niveles.json` (investigación con cada cita abierta y leída) y vive en `src/i18n/es.json` como `levelN.learn.practice|mexico|limits` y `levelN.learn.source.<n>.title|url`. La tarjeta se arma en `src/ui/learn.ts`: una sección solo aparece si existe su clave.
- **Reglas:** solo se escriben y se muestran fuentes con `verificada = true`; las 4 URL no verificadas (HCM de pago y tres sitios que respondieron 403) no aparecen ni se usan en los textos. Donde no hay fuente mexicana (niveles 4, 6, 8 y 14) se muestra «Sin fuente verificada» en gris, no se oculta. `tests/learn.test.ts` lo comprueba contra el JSON de la investigación.
- **Textos corregidos** (solo `levelN.learn.how`; no se tocó ningún parámetro del motor ni de `src/levels/*.json`, y los resultados dorados no se movieron):
  - Nivel 4: decía que todos los planes comparten el ciclo para poder coordinar; ahora dice que el nivel usa un ciclo para los dos periodos y que en la práctica cada periodo puede tener el suyo.
  - Nivel 6: el verde máximo «≈ 1,5 a 2 veces» pasa a 1,25 a 1,5 (hasta 1,7 con poco volumen), que es lo que dice el manual de la FHWA; el juego no calcula ese factor, el tope se elige entre 15 y 60 s.
  - Nivel 7: «hueco crítico ≈ 4 s» pasa a «entre 3,2 y 5,2 s», que es lo que usa el motor.
  - Nivel 9: se aclara que 1,2 m/s es la velocidad del juego.
  - Nivel 11: detección «60 a 70 m» pasa a «entre 6 y 75 m» (`priority.ts`).
  - Nivel 12: detección «100 m» pasa a «110 m» (`priority.ts`).
  - Nivel 14: «hueco crítico ≈ 4 s» pasa a los 3,6 s de referencia del motor (`CAR.ringNeed`).
  - Nivel 16: «para niños se usa 1,0 m/s o menos» pasa a «1,2 m/s para todos», que es lo que hace el motor.
- **Decisiones pendientes de Alex** (¿se cambia el código para seguir a la fuente? Hoy la diferencia solo se declara en «Lo que este juego simplifica»; cambiarla mueve los resultados dorados y la calibración de estrellas):
  1. Velocidad peatonal: 1,2 m/s en el juego contra 1,07 m/s (3,5 ft/s) del MUTCD 2009 para el despeje (niveles 9 y 16).
  2. Mínimo del control `walk`: 3 s contra el mínimo de 4 s que admite el MUTCD (recomienda 7 s).
  3. Escolares: el juego no tiene una velocidad menor para niños (el MUTCD pide considerar menos de 1,07 m/s; ninguna fuente leída da la cifra).
  4. Zona escolar: los vehículos llegan a 50 km/h; la LGMSV (art. 49, fracc. III, inciso b) limita a 20 o 30 km/h.
  5. Glorieta: hueco de referencia de 3,6 s contra 5,1 s del NCHRP 572 (rango local 2,5 a 5,5 s); además la simulación no usa la fórmula de capacidad que cita el nivel.
  6. Hora pico y evento: un solo ciclo para todos los periodos, cuando el manual dice que el ciclo suele cambiar con la hora.
  7. Menores, solo anotadas: todo-rojo con vehículo de 4,5 m (el manual cita 6,1 m); distancias de detección y topes de prioridad sin fuente; la fórmula de espera media del peatón y la ocupación de 1,4 personas por coche no se verificaron en una fuente abierta.

### Capítulo Transporte público (fase 2a) (2026-12-09)

Tres niveles jugables sobre el motor de línea de la fase 1: **17 «Intervalo y espera»**, **18 «Amontonamiento y retención»** y **19 «Autobús descompuesto»** (capítulo 6, posiciones 16 a 18 de la campaña). Cada uno en las tres dificultades, con historia (Santa Elena, directora Valdez), tarjeta «Aprende» con fuentes, estrellas e informe técnico en Profesional. El motor de la fase 1 (`src/sim/line.ts`) **no se tocó**; los valores dorados tampoco.

**Decisiones**
- **Lista aparte, campaña común.** Los niveles de línea viven en `LINE_LEVELS` y no en `LEVELS`: `LEVELS` es la lista de cruces que recorren `levels.test.ts`, `learn.test.ts` y los dorados (todos llaman a `createWorld`). El menú, el desbloqueo (1★ en el anterior), «Siguiente», `?nivel=` y `positionOf` usan `CAMPAIGN` = cruces + líneas ordenados por `LEVEL_CHAPTER`. Los ids 17 a 19 son claves estables del progreso.
- **Módulos nuevos:** `src/sim/lineLevel.ts` (plan del jugador → configuración del motor, puntaje, escenarios, presupuesto), `src/render/line.ts` (diagrama), `src/ui/lineLevel.ts` (pantalla) y `src/ui/lineReport.ts` (tabla de escenarios e informe). `app.ts` solo decide qué pantalla abrir.
- **Una misma línea de ejemplo para los tres niveles** (ficticia, sin datos de ninguna ciudad): circuito de 6 km, 12 paradas iguales, 1,5 pasajeros/min por parada, 25 % de los de a bordo baja en cada parada, 7 m/s entre paradas, capacidad 80, retención en una de cada tres paradas. Corrida de 2 h, 5 semillas; escenarios de cada dificultad como en los cruces (normal; +10 %; +20 % de **pasajeros**).
- **El plan se fija con el día normal.** El intervalo programado (H = vuelta nominal / unidades) y el umbral de retención (holgura × H) se calculan con la demanda normal y no cambian en el día pico: el plan se decide antes de saber cómo viene el día.
- **Puntaje (s por pasajero, menos es mejor):**
  - 17: espera media + costo operativo repartido entre los pasajeros, con **10 pasajero·hora por unidad·hora** (SUPUESTO sin fuente; es lo único que se fijó antes de ver ningún barrido, y no se volvió a tocar). Sin un costo, la espera solo baja con la flota y no hay decisión.
  - 18: espera media + tiempo medio a bordo, con el mismo peso (SUPUESTO). Sin el tiempo a bordo, más holgura siempre «gana».
  - 19: espera media + tiempo de los pasajeros varados repartido entre todos. `strandedPassengers` del motor solo mira el final, así que la capa del nivel acumula pasajero·s varados paso a paso.
- **Incidente sin resolver = 0★** (como un plan con riesgo): si al terminar la unidad sigue en el carril o queda gente varada, el plan no aprueba. Es una regla del juego, no un resultado del modelo (ver hallazgos).
- **Presupuesto por dificultad en el 19** (miles de pesos ficticios): grúa normal 10, grúa urgente 30, relevo 20, retorno corto 10; presupuesto de 30 en Hobbie y 40 en Entusiasta y Profesional. `budget` admite un número o un valor por dificultad.
- **Tiempo comprimido:** a ×1 se simula un paso (0,5 s) por cuadro, ≈ 30 s simulados por segundo; la corrida de 2 h dura ≈ 4 min (1 min a ×4). Se avisa junto a los botones de velocidad. `?t=` adelanta con el paso de la línea.
- **Diagrama:** el circuito se dibuja como ida (arriba) y vuelta (abajo), de modo que x y L − x quedan enfrentados: es el supuesto geométrico del retorno corto. Paradas (rombo azul = parada de control), un punto por pasajero esperando (hasta 10) y el número, que se pone naranja o rojo cuando el primero de la fila lleva más de 1 o 2 intervalos; autobuses con barra de ocupación; insignias de retenido (pausa amarilla), detenido detrás de otro (naranja) y descompuesto (rojo), y la etiqueta de varados.
- **Calibración (`npm run calibrar-linea -- 17 18 19`):** como hay pocos planes (10, 22, 110 y 12), recorre **todas** las combinaciones de la rejilla en vez de buscar por coordenadas; guarda el mejor y fija umbrales como múltiplos suyos: Hobbie 1,04 / 1,15 / 1,3, Entusiasta 1,04 / 1,12 / 1,25, Profesional 1,03 / 1,1 / 1,2 (más estrechos que los de los cruces porque el puntaje lleva un término fijo grande). El 19 usa 1,05 / 1,35 / 1,6 porque sus planes son discretos y el siguiente escalón queda lejos. **Estos multiplicadores se eligieron después de ver los barridos exploratorios** (para que los empates con el mejor plan den 3★ y el escalón siguiente 2★); no cambian qué plan gana, solo cuántas estrellas da cada uno. Para decidir si hay una decisión real imprime el barrido, el ganador de cada escenario y la **diferencia pareada** (misma semilla) entre el mejor plan y cada rival, con su dispersión.

**Supuestos (ninguno es dato de Querétaro ni de otra ciudad)**
- Los del motor (fase 1): 4 s de puertas, 3 s por pasajero que sube, 2 s por el que baja, sin adelantamiento, una unidad por parada.
- Avería a los 30 min en x = 1 750 m (a media ida, lejos de las terminales); grúa normal: carril libre a los 30 min; urgente: a los 10 min; relevo: llega a los 10 min, transbordo de 60 s; retorno corto: 2 min por unidad. Costos y presupuestos, ficticios.
- El punto de la avería **sí importa**, y se cambió después de un primer barrido: con x = 2 750 m (junto a la terminal) el retorno corto deja sin servicio una sola parada, casi no cuesta y aparece en todos los mejores planes; se pasó a x = 1 750 m (a media ida, donde deja cinco paradas sin servicio) por ser el caso general. No se probó ningún otro punto. **Los costos y los presupuestos del 19 se eligieron después de ver el barrido de las 12 combinaciones**, para que el presupuesto obligue a elegir: no son un resultado, son el diseño del reto.

**Resultados de calibración** (puntaje medio; entre corchetes, día normal | día pico; Δ = diferencia pareada con el mejor ± desviación)
- **17, flota** (por defecto 3 unidades):

  | Unidades | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 |
  |---|---|---|---|---|---|---|---|---|
  | Espera media (s), día normal | 330 | 184 | 128 | 96 | 77 | 65 | 47 | 37 |
  | Costo por pasajero (s), Hobbie | 430 | 318 | **295** | 297 | 311 | 332 | 382 | 438 |
  | Profesional (normal y +20 %) | 543 | 319 | 289 | **283** | 293 | 311 | 354 | 405 |

  Mínimo interior y plano: 5 y 6 empatan en Hobbie y Entusiasta (Δ 1,9 ± 2,0 y 0,1 ± 2,6: no es una señal, y los dos dan 3★); 4 y 7 ya pierden en todas las corridas (Δ 23 ± 1,5 y 16 ± 2,2). Con +20 % la flota de 5 deja gente abajo y gana 6. Umbrales: 306,9 / 339,3 / 383,6; 300,5 / 323,6 / 361,2; 291,2 / 311 / 339,3.
- **18, retención** (por defecto apagada: 994 s, CV 1,6, 41 % de intervalos amontonados, ≈ 440 pasajeros que no caben):
  - Hobbie (retención + holgura): mejor **1,1 × H = 520 s** (espera 96 s, CV 0,08). 1,15: Δ 14 ± 3; 1,2: Δ 32 ± 4; 1,5: Δ 144 ± 4; 1,05: Δ 38 ± 46 (inestable); 1,0: Δ 117 ± 51. Óptimo interior claro. Umbrales 540,7 / 597,9 / 675,9.
  - Entusiasta y Profesional (+ tope de parada): mejor **holgura 1,05 con tope de 45 s** (518,5 y 530,7). El tope de 20 s es desastroso (≥ 1 580 s) y el de 30 s malo (de 624 a 1 110 s según la holgura: dejan abajo a 800 a 2 000 pasajeros; solo 30 s con holgura 1,0 alcanza 1★ en Entusiasta); 60 s y «sin tope» quedan 3 % detrás (sin tope, lo mejor es 1,15: Δ 19 ± 7 en Entusiasta, peor en 10 de 10). Umbrales 539,2 / 580,7 / 648,1 y 546,6 / 583,7 / 636,8.
- **19, avería** (por defecto sin respuesta: 1 750 s y sin resolver):

  | Plan | Costo | Puntaje (día normal) |
  |---|---|---|
  | Grúa urgente + relevo + retorno | 60 | 213 |
  | Grúa normal + relevo + retorno | 40 | 226 |
  | Grúa urgente + relevo | 50 | 282 |
  | Grúa urgente + retorno | 40 | 294 |
  | Grúa urgente | 30 | 338 |
  | Grúa normal + relevo | 30 | 409 |
  | Grúa normal + retorno | 20 | 414 |
  | Grúa normal | 10 | 716 |
  | Relevo + retorno, sin grúa | 30 | 645 (sin resolver) |

  Con 30 (Hobbie) gana la grúa urgente sola (Δ de las otras dos opciones: 71 ± 23 y 76 ± 14, peores en 5 de 5). Con 40 gana grúa normal + relevo + retorno (232 y 241; la siguiente, grúa urgente + retorno, Δ 69 ± 13 y 66 ± 10, peor en 10 de 10). Mismo ganador en día normal y pico. Umbrales 355,1 / 456,6 / 541,2; 243,3 / 312,8 / 370,7; 252,6 / 324,8 / 385.

**Hallazgos (no se forzó ningún parámetro)**
- **Con el tope de parada, la holgura casi deja de importar:** con tope de 45 s, 1,0, 1,05 y 1,1 quedan en un empate (Δ 6 a 12 con desviación de 6 a 15). El tope hace de regulador. Por eso las estrellas de Entusiasta y Profesional no dependen de esa elección (5 y 6 planes dan 3★, entre ellos 1,15 sin tope).
- **Con retención, la holgura no cambia la espera** (95 a 110 s entre 1,1 y 1,5): lo que sube es el tiempo a bordo. Coincide con la nota de la fase 1 (puertas abiertas durante la retención).
- **Sin presupuesto, en el 19 «todo a la vez» domina:** no hay decisión sin el lado del costo. La decisión del nivel existe por el presupuesto, y así se dice en «Lo que este juego simplifica».
- **El modelo no castiga dejar la unidad en el carril si hay relevo y retorno** (645 s sin grúa contra 716 s con grúa normal sola): como no hay destinos ni tráfico general, una línea recortada «funciona». Eso es lo contrario de la práctica, así que no se dejó a la simulación: la regla «incidente sin resolver = 0★» lo impide y la tarjeta lo explica.
- **Con poco presupuesto gana despejar rápido; con más, gana repartirlo** (grúa normal + relevo + retorno le gana a grúa urgente + retorno). Es coherente con la idea de despejar el carril como prioridad, pero depende de los tiempos supuestos (30 y 10 min).

**Controles probados y descartados (no producen una decisión)**
- *Holgura en el 17 (no incluida; no es que no importe):* el 17 solo tiene la flota en las tres dificultades (cambian los escenarios y los umbrales), con la holgura fija en 1,2. Un barrido posterior muestra que sí mueve el puntaje: con 6 unidades en Profesional, 365 / 303 / 284 / **283** / 286 / 295 para 1,0 / 1,1 / 1,15 / 1,2 / 1,3 / 1,5 (meseta de 1,15 a 1,3); en Hobbie con 5 unidades el mejor es 1,05 (290 contra 295 con 1,2). Podría ser un control de Profesional; no se agregó para no repetir la decisión del 18.
- *Cada cuántas paradas se controla (18):* más puntos de control nunca empeoran (1 de cada 1, 2 o 3 empatan; solo la terminal no alcanza). Óptimo en el borde: queda fijo en una de cada tres.
- *Holgura en el 19:* como el puntaje no lleva tiempo a bordo, más holgura siempre mejora (óptimo en el borde, 1,5). Queda fija en 1,2. Por eso Entusiasta y Profesional no agregan controles en el 19: cambia el presupuesto.

**Qué NO enseña**
- No hay datos de Querétaro ni de ninguna ciudad; los tiempos de grúa y relevo son supuestos y no un protocolo real (no se encontró ninguno publicado).
- La fórmula (H/2)(1 + CV²) se muestra en el informe junto a la medición, pero solo está comprobada sin retención; la fuente original (Osuna y Newell, 1972) no se pudo abrir y aparece como «sin fuente verificada».
- El retorno corto no perjudica a quien iba más allá del bloqueo (no hay destinos); el carril bloqueado no afecta a coches (no hay tráfico general ni choques secundarios); la unidad de relevo no despeja el carril.
- El amontonamiento es más severo y rápido que en la calle (sin adelantamiento, una plaza por parada), y la retención es la más simple (intervalo hacia adelante), no la de Daganzo ni la de Xuan et al.
- El peso del costo operativo (17) y la suma espera + a bordo (18) son criterios del juego: con otros pesos el óptimo se mueve.
- Las respuestas al incidente se eligen antes de la corrida, no en vivo (igual que la ambulancia): la corrida sigue siendo determinista.

**Fuentes en «Aprende»:** solo las que la investigación abrió (Xuan et al. 2011, FHWA TIM y sus medidas, MUTCD 11ª ed. cap. 6O, LGMSV, ENAMOV y la guía del reglamento municipal de Querétaro, esta última con sus tres reservas). «Servicio puente» se explica como término ferroviario sin enlace (sus dos fuentes no se abrieron); de Delgado et al. (2012) solo se leyó el resumen y no se cita ninguna cifra; al TCQSM no se le atribuye nada. `tests/lineLevels.test.ts` fija la lista de enlaces permitidos.

**Pendientes del capítulo**
- **Nivel D, tiempo de abordaje y puertas:** cobro a bordo contra prepago, número de puertas, tope de parada como conteo. Necesita cotejar los segundos por pasajero con el TCQSM (no se pudo abrir).
- **Nivel E, troncal y alimentadoras con transbordo:** hace falta que los pasajeros tengan destino y que haya más de una línea; el motor actual no tiene ninguna de las dos cosas.
- **Nivel F, una ruta para Querétaro con datos reales parciales:** R301 (14 paradas, 7 unidades, ≈ 15 min) o Paseo 5 de Febrero; intervalos y demanda por parada no se publican, así que irían marcados `ESTIMADO`.
- También: línea de ida y vuelta con terminales y tiempo de regulación, adelantamiento y paradas de varias plazas, respuestas al incidente en vivo, y revisar con un texto de referencia la fórmula de la espera.

### Pendiente del alcance original

Retornos, rampa de incorporación, ciclovía, cruce con ferrocarril, incidente con desvío, falla de semáforo (intermitente), red 2×2 adaptativa, red con transporte público y emergencias, y los dos corredores reales (León y Querétaro, que siguen como `PENDIENTE` hasta tener datos abiertos verificados). También queda el neerlandés (archivado) y el control en vivo durante la corrida (hoy el jugador responde con el plan, no con clics).

## 14. Reglas para el agente

1. Un hito a la vez; commits pequeños y descriptivos.
2. Probar `sim/` con Vitest antes de dibujar nada.
3. No agregar dependencias sin necesidad; justificar cada una.
4. Nada de datos inventados de ciudades reales.
5. Si algo del spec es ambiguo, anotarlo en la sección 13 en vez de adivinar.
