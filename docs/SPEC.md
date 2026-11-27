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
- **Hosting:** GitHub Pages, publicado con una GitHub Action (`.github/workflows/pages.yml`). El resto de opciones (Neocities, servidor propio, dominio) quedan abiertas para M8.
- **Idiomas:** solo `es` por ahora.

### Ambigüedades anotadas (no se adivinó, se tomó la opción mínima)

- **Dificultad Hobbie vs. nivel 1:** la tabla de la sección 5 dice que Hobbie configura "tiempo fijo o adaptativo, botón peatonal, prioridad a ambulancias", pero el nivel 1 enseña tiempo fijo (ciclo y verde). En la maqueta, Hobbie en el nivel 1 solo configura el **ciclo** (reparto 50/50); el resto de controles llega con sus niveles.
- **Reparto de verdes en el nivel 1:** el SPEC lo enseña en el nivel 2, así que el nivel 1 usa reparto igual.
- **Parada:** la maqueta cuenta una parada por vehículo (a quien tuvo que detenerse antes de la línea), no cada arranque y frenado dentro de la cola.
- **Demora media:** incluye a los vehículos que siguen esperando al terminar la corrida, para que un ciclo saturado no parezca bueno por haber atendido a pocos.
- **Demanda y umbrales del nivel 1:** 550 veh/h por rama, corrida de 900 s, semilla 1, estrellas a 26 / 40 / 90 s de demora media. Son datos **de ejemplo** de un cruce genérico (no de una ciudad real), calibrados con `npm run calibrar`.
- **Modelo de seguimiento:** IDM con parámetros por defecto razonables (`src/sim/world.ts`, objeto `CAR`); el flujo de saturación resulta cercano a 1800 veh/h/carril (hay prueba).
- **Un solo carril por rama y solo movimientos de frente** en M1/M2; giros llegan con los tipos de cruce (M5).

## 14. Reglas para el agente

1. Un hito a la vez; commits pequeños y descriptivos.
2. Probar `sim/` con Vitest antes de dibujar nada.
3. No agregar dependencias sin necesidad; justificar cada una.
4. Nada de datos inventados de ciudades reales.
5. Si algo del spec es ambiguo, anotarlo en la sección 13 en vez de adivinar.
