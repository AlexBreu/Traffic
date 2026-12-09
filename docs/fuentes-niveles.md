# Fuentes por nivel

Material educativo con fuente para la tarjeta «Aprende» de cada nivel. Investigación del 2026-12-09. El mismo contenido está en `fuentes-niveles.json` (los dos archivos salen del mismo guion, así que no difieren).

## Resumen

- Niveles cubiertos: 15 (ids 1 a 9 y 11 a 16).
- Fuentes distintas (por URL): 21. Verificadas (se abrió la URL y se leyó el pasaje): **17**. No verificadas: **4**.
- Citas por nivel: 52 en total, 46 verificadas y 6 marcadas NO VERIFICADO (estas no se usan en los textos «En la práctica» ni «Y en México»).
- Niveles con «Sin fuente verificada» en México: 4, 6, 8, 14 (4 de 15).
- La NOM-034-SCT2/SEDATU-2022 se leyó en la página del DOF, incluido su capítulo 8 (semáforos): describe los dispositivos pero no fija tiempos. El manual de la SICT al que remite no se pudo abrir.
- El campo `comparacion_con_juego` (extra respecto al formato pedido) compara los valores de la fuente con `src/sim/*.ts`.

| Nivel | Nombre | Fuentes verificadas | No verificadas | México |
|---|---|---|---|---|
| 1 | Tiempo fijo | 4 | 0 | norma o ley, sin valores |
| 2 | Reparto de verdes | 3 | 0 | norma o ley, sin valores |
| 3 | Amarillo y todo-rojo | 5 | 0 | norma y límite de velocidad |
| 4 | Hora pico asimétrica | 1 | 0 | sin fuente |
| 5 | Detectores y semáforo actuado | 2 | 0 | norma o ley, sin valores |
| 6 | Verde mínimo y máximo | 1 | 0 | sin fuente |
| 7 | Giro izquierdo: permitido o protegido | 3 | 1 | regla específica |
| 8 | Cruce en T | 1 | 0 | sin fuente |
| 9 | Fase peatonal | 5 | 1 | norma o ley, sin valores |
| 11 | Prioridad al autobús | 5 | 1 | norma o ley, sin valores |
| 12 | Ambulancia: prioridad a emergencias | 4 | 0 | norma o ley, sin valores |
| 13 | Evento masivo: salida de estadio | 2 | 0 | norma o ley, sin valores |
| 14 | Glorieta o semáforo | 1 | 3 | sin fuente |
| 15 | Onda verde: tres cruces | 3 | 0 | norma y límite de velocidad |
| 16 | Cruce escolar | 6 | 0 | regla específica |

## Nivel 1: Tiempo fijo

**En la práctica.** El Traffic Signal Timing Manual de la FHWA (§6.6.2) da la ecuación de Webster tal como la usa el juego: C = (1,5·L + 5)/(1 − Y), con L el tiempo perdido por ciclo e Y la suma, sobre las fases, del volumen del carril crítico entre el flujo de saturación. El mismo manual advierte que Webster la obtuvo para minimizar la demora con llegadas aleatorias y que estos métodos no valen en condiciones sobresaturadas. Como aproximación práctica propone 1 800 veh/h por carril de flujo de saturación y unos 2 s de tiempo perdido al arrancar (§3.4.3); el valor «ideal» que suele suponerse es 1 900 autos/h/carril (§3.3.2).

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (DOF 19/09/2023, vigente desde el 18/11/2023) define los semáforos como dispositivos electrónicos que ordenan y regulan el tránsito de peatones y vehículos con luces operadas por una unidad de control (numeral 8.4). Para que el proyecto y la operación sean correctos exige un estudio de ingeniería de tránsito con volúmenes por cuartos de hora de cada movimiento, volúmenes de peatones, velocidad permitida, geometría y siniestros (8.4.3). La norma no fija la duración del ciclo.

**Lo que este juego simplifica.** Un solo carril por rama y solo movimiento de frente, con reparto fijo 50/50 y demanda de ejemplo (cruce genérico, no una ciudad real). El ciclo de Webster (≈ 47 s) cae en el borde bajo de la zona plana que mide la simulación (50 a 100 s): son compatibles, no iguales.

**Comparación con el juego.** Fórmula de Webster: COINCIDE (src/sim/webster.ts usa C0 = (1,5·L + 5)/(1 − Y)). Flujo de saturación: COINCIDE con la aproximación práctica del manual (1 800 veh/h/carril) y es menor que el valor ideal de 1 900. Arranque perdido 2 s: COINCIDE. Tiempo perdido por fase: el juego usa amarillo + todo-rojo + 2 − 2 = 4,5 s con los valores por defecto (3,5 + 1); el manual cita 4 s por fase como valor por defecto del HCM: DIFIERE en 0,5 s porque el juego lo deriva de los tiempos de despeje que elige el jugador.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 6 «Coordination»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter6.htm): §6.6.2: ecuación 6-1 «C = (1.5L + 5) / (1.0 - Y)»; «L = lost time per cycle»; «Y = critical lane volume divided by the saturation flow, summed over the phases»; «…intended to minimize delays when arrivals are random»; «Oversaturated conditions require special considerations, and these models are not valid during that range of conditions.»
- [verificada] [FHWA, Traffic Signal Timing Manual (FHWA-HOP-08-024), cap. 3 «Operational and Safety Analysis»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter3.htm): §3.4.3: «A useful approximation for saturation flow rate is to assume a value of 1800 vehicles per hour for each lane»; «assume a startup lost time of approximately 2 seconds». §3.3.2: saturación ideal «typically assumed to be 1,900 passenger cars per hour per lane». §3.3.3: «The HCM defines a default value of 4 seconds per phase for total lost time».
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4: «Los semáforos son dispositivos electrónicos que sirven para ordenar y regular el tránsito de peatones y vehículos en calles y carreteras por medio de luces generalmente de color rojo, ámbar, verde o blanco, operados por una unidad de control.» Numeral 8.4.3: «se debe efectuar un estudio de ingeniería de tránsito» que considere «El volumen de vehículos que ingresan a la intersección por cuartos de hora, para cada movimiento o maniobra, y cada vía de acceso». En el capítulo 8 de la norma no aparece ninguna duración (ni de ámbar, ni de todo-rojo, ni de ciclo) ni una velocidad peatonal: remite al «manual» para los detalles.
- [verificada] [Secretaría de Economía (PLATIICA), ficha de la NOM-034-SCT2-SEDATU-2022](https://platiica.economia.gob.mx/normalizacion/nom-034-sct2-sedatu-2022/): Publicación en DOF «19/9/2023», entrada en vigor «18/11/2023», estatus «Vigente», dependencia SICT.

## Nivel 2: Reparto de verdes

**En la práctica.** El manual de la FHWA define los repartos (splits) como la porción del ciclo que se asigna a cada fase y dice que se calculan con las fases del cruce y la demanda esperada (§6.3.3). Una política común es repartir el verde de modo que la relación volumen/capacidad de los movimientos críticos quede igual (§6.6.3). El verde que cuenta es el «efectivo»: el tiempo en que el movimiento realmente avanza, descontando el tiempo perdido (§3.3.3).

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (numeral 8.4.3) exige que el estudio de ingeniería de tránsito de un semáforo registre el volumen de vehículos por cuartos de hora para cada movimiento y cada vía de acceso: son los datos con los que se calcula un reparto. La norma no da un método para repartir el verde.

**Lo que este juego simplifica.** Dos fases, un carril por rama, sin giros ni peatones. El reparto se elige en pasos de 5 % entre 20 y 80 %, sobre el verde efectivo. La demanda es de ejemplo.

**Comparación con el juego.** Regla de reparto: COINCIDE. El texto del juego (g₁ : g₂ = y₁ : y₂ para igualar el grado de saturación x = y·C/g) es la misma política de igualar v/c que cita el manual; webster.ts calcula gWebster = (C0 − L)·(y/Y). El manual añade otra práctica que el juego no modela: dar capacidad de diseño a los movimientos menores y el resto al movimiento coordinado.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 6 «Coordination»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter6.htm): §6.3.3: «Within a cycle, splits are the portion of time allocated to each phase at an intersection.» §6.6.3: «One common policy allocates the green time such that the volume to capacity ratios for the intersection critical movements are equal in the coordinated cycle length.»
- [verificada] [FHWA, Traffic Signal Timing Manual (FHWA-HOP-08-024), cap. 3 «Operational and Safety Analysis»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter3.htm): §3.1 y §3.3.3: definición de «effective green time» y su relación con el tiempo perdido; §3.3.4: la capacidad depende del verde efectivo g.
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.3: «El volumen de vehículos que ingresan a la intersección por cuartos de hora, para cada movimiento o maniobra, y cada vía de acceso». No contiene método de reparto.

## Nivel 3: Amarillo y todo-rojo

**En la práctica.** El MUTCD (edición 2009, §4D.26) exige fijar el amarillo con prácticas de ingeniería y recomienda que dure entre 3 y 6 segundos; el todo-rojo, cuando se usa, no debería pasar de 6 s. El manual de la FHWA (§5.3.2) da la fórmula: amarillo = t + v/(2a) (más un término por pendiente) y despeje en rojo = (W + L)/v, y dice que suelen citarse t = 1,0 s, a = 10 ft/s² (3,05 m/s²) y un vehículo de 20 ft (6,1 m). Añade que, si hace falta todo-rojo, puede fijarse entre 0,5 y 2 s según criterio de ingeniería. La 11.ª edición del MUTCD (2023, §4F.17) mantiene el rango de 3 a 6 s.

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (numeral 8.4.1.4) fija la secuencia roja-verde-ámbar-roja y define el ámbar como el aviso de que el verde terminó y el rojo está por iniciar, por lo que hay que disminuir la velocidad para detenerse; no fija su duración ni menciona un intervalo de todo-rojo. La Ley General de Movilidad y Seguridad Vial (art. 49, fracc. III) limita a 50 km/h las avenidas primarias sin acceso controlado y los accesos de cualquier intersección: es la velocidad con la que el juego calcula el amarillo.

**Lo que este juego simplifica.** El conductor del juego decide frenar o pasar con 1 s de reacción y 3,05 m/s², sin pendiente ni distintos tipos de conductor. «Riesgo» es cruzar la línea en rojo o coincidir vehículos de fases distintas dentro de la caja, y cualquier evento deja el nivel en 0 estrellas.

**Comparación con el juego.** Fórmula del amarillo: COINCIDE (CAR.tReact = 1 s y CAR.bStop = 3,05 m/s² en world.ts; 1 + 13,9/(2·3,05) ≈ 3,3 s a 50 km/h). Rango: el amarillo por defecto del juego (3,5 s) está dentro de 3 a 6 s; el valor inicial del nivel 3 (2 s) y el mínimo del control (1 s) quedan a propósito por debajo del mínimo de 3 s del MUTCD, para que el jugador vea el riesgo. Todo-rojo: misma forma (w + L)/v; el juego usa un coche de 4,5 m y el manual cita 6,1 m, así que con caja de 12 m da ≈ 1,2 s en el juego contra ≈ 1,3 s: DIFIERE poco. El control permite todo-rojo de 0 a 4 s.

**Fuentes.**

- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4D (secciones 4D.26 y 4D.27)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4d.htm): §4D.26 ¶03: «The duration of the yellow change interval shall be determined using engineering practices.» ¶14: «A yellow change interval should have a minimum duration of 3 seconds and a maximum duration of 6 seconds.» ¶15: «a red clearance interval should have a duration not exceeding 6 seconds.»
- [verificada] [FHWA, MUTCD 11.ª edición (2023), Parte 4 (PDF), sección 4F.17](https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/part4.pdf): «A yellow change interval should have a minimum duration of 3 seconds, and a maximum duration of 6 seconds.» (texto extraído del PDF descargado; solo se comprobó esta frase de la 11.ª edición).
- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 5 «Basic Signal Timing Procedure and Controller Parameters»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter5.htm): §5.3.2, ec. 5-2: «CP = [ t + (1.47v / 2(a + 32.2g)) ] + [ (W + L sub V) / 1.47v ]»; «the values of t = 1.0 s, a = 10 ft/s2, and Lv = 20 ft are often cited»; «If a red-clearance interval is needed, its value may be set at 0.5 to 2 seconds, as determined by engineering judgment.»
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 49, fracc. III: «d) 50 km/h en avenidas primarias sin acceso controlado.» y «Ninguna intersección, independientemente de la naturaleza de la vía, podrá tener velocidad de operación mayor a 50 km/h en cualquiera de sus accesos.»
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.1.4: «La secuencia de activación de las señales luminosas debe ser roja-verde-ámbar-roja»; «Señal luminosa ámbar: advierte a los conductores que el periodo de verde asignado a un flujo vehicular ha terminado y está por iniciar el periodo de rojo, por lo tanto, deben disminuir la velocidad para detenerse si se encuentran antes de la intersección.» En el capítulo 8 de la norma no aparece ninguna duración (ni de ámbar, ni de todo-rojo, ni de ciclo) ni una velocidad peatonal: remite al «manual» para los detalles.

## Nivel 4: Hora pico asimétrica

**En la práctica.** El manual de la FHWA (§6.5) explica que un programa por hora del día decide qué plan está activo y que los programas más simples definen un plan de pico matutino, uno fuera de pico y uno de pico vespertino entre semana. También dice que, en general, los semáforos no operan con los mismos parámetros ni las mismas longitudes de ciclo a todas horas.

**Y en México.** Sin fuente verificada

**Lo que este juego simplifica.** El nivel dura 15 minutos con dos periodos de 7,5 min en los que la demanda (de ejemplo) se invierte; el jugador da un reparto por periodo y el ciclo es el mismo en ambos. El cambio de plan es instantáneo: no hay transición entre planes.

**Comparación con el juego.** Planes por periodo: COINCIDE en la idea (un plan por periodo de demanda). DIFIERE en el ciclo: el texto actual de «Aprende» dice que todos los planes comparten el mismo ciclo; el manual dice lo contrario para planes de horas distintas (lo que debe ser igual es el ciclo de los cruces coordinados dentro de un mismo plan, §6.3.1). Conviene corregir esa frase.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 6 «Coordination»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter6.htm): §6.5: «The time-of-day schedule determines what time a plan will be active.»; «The simplest schedules typically define an a.m., off-peak, and p.m. peak for weekdays»; «In general, traffic signals do not operate within the same pattern parameters and cycle lengths at all times.» §6.3.1: «Cycle lengths must be the same for all intersections in the coordination plan».

## Nivel 5: Detectores y semáforo actuado

**En la práctica.** En el manual de la FHWA (§5.4.2) el «passage time» (también llamado extensión de vehículo) es el tiempo máximo que puede pasar entre dos llamadas de vehículos sin que la fase termine por falta de demanda (gap out). Para detección de presencia, su rango típico va de 1 a 4 segundos, y el intervalo máximo admisible entre vehículos que recomienda es de 3,0 s cuando no se usa reducción de hueco.

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (numeral 8.7) lista los detectores para vehículos motorizados (lazo inductivo, magnetómetros, procesadores de imagen de video, radares de microondas, entre otros), exige que estén conectados a un equipo de control y pide una confiabilidad de 85 % cuando se usan para conteos. El equipo de control procesa la información de los detectores con una programación definida (8.8). La norma no da tiempos de extensión.

**Lo que este juego simplifica.** El nivel 5 es una demostración: enseña con un panel en vivo cómo decide el actuado y solo exige pasar a modo actuado. El detector es una zona fija delante de la línea de alto (8 m el lazo, 45 m la cámara) que nunca falla, y el actuado del juego no maneja fases de flecha izquierda.

**Comparación con el juego.** Extensión: el juego usa 3 s por defecto con un control de 1 a 6 s; el manual da 1 a 4 s como rango típico: COINCIDE el valor por defecto, y el tope de 6 s queda fuera de lo típico. Lógica (verde mínimo, extensión, verde máximo si hay llamada contraria): COINCIDE con actuated.ts. Longitud de la zona de detección (8 m / 45 m): no se comparó con ninguna fuente.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 5 «Basic Signal Timing Procedure and Controller Parameters»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter5.htm): §5.4.2: «Passage time, sometimes called passage gap, vehicle extension, or unit extension»; «Passage time defines the maximum time separation that can occur between vehicle calls without gapping out the phase.»; «Gap reduction not used: MAH = 3.0 s»; «This range extends from about 1 to 4 seconds for presence mode detection».
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.7: «Los detectores de vehículos motorizados pueden ser de lazo inductivo, magnetómetros, sondas de micro lazo, procesadores de imagen de video, radares de microondas, infrarrojos, ultrasónicos, de matriz acústica y antenas RFID»; «Se debe garantizar que los equipos tengan un nivel de confiabilidad del ochenta y cinco (85) por ciento cuando sean utilizados para conteos»; «deben estar conectados a un equipo de control». Numeral 8.8: «Procesa la información que recibe de los dispositivos de detección, con base en una programación definida.»

## Nivel 6: Verde mínimo y máximo

**En la práctica.** El manual de la FHWA (§5.3.1, tabla 5-3) da verdes mínimos típicos para fases de frente según la vía: 7 a 15 s en arterias principales de hasta 40 mph (64 km/h), 4 a 10 s en arterias menores y 2 a 10 s en colectoras y locales. Para el verde máximo propone multiplicar por 1,25 a 1,50 el verde que minimiza la demora (hasta 1,7 veces con poco volumen), y su tabla 5-5 da de 40 a 60 s para arterias principales de hasta 40 mph y de 30 a 50 s para arterias menores.

**Y en México.** Sin fuente verificada

**Lo que este juego simplifica.** Dos fases de frente con un carril por rama; el actuado no tiene flechas, peatones ni coordinación. Los mismos topes se aplican a las dos fases y la demanda es de ejemplo.

**Comparación con el juego.** Verde mínimo: el juego usa 8 s por defecto (control de 4 a 20 s) y el texto dice «≈ 7 a 10 s»: COINCIDE con la tabla 5-3. Verde máximo: el valor general del juego es 40 s (control de 15 a 60 s), dentro de la tabla 5-5; el nivel 6 arranca a propósito con 15 s, un valor que no aprueba. DIFIERE el factor: el texto de «Aprende» dice «1,5 a 2 veces» el verde de tiempo fijo y el manual dice 1,25 a 1,50 (hasta 1,7 en periodos de poco volumen). Conviene corregir esa frase.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 5 «Basic Signal Timing Procedure and Controller Parameters»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter5.htm): §5.3.1, tabla 5-3 «Typical minimum green interval duration needed to satisfy driver expectancy»: Through / Major Arterial (40 mph or less) «7 to 15»; Minor Arterial «4 to 10»; Collector, Local, Driveway «2 to 10». «The minimum-delay green interval durations are multiplied by a factor ranging from 1.25 to 1.50»; «up to 1.7 times the calculated average time for the phase». Tabla 5-5: Major Arterial (40 mph or less) «40 to 60»; Minor Arterial «30 to 50».

## Nivel 7: Giro izquierdo: permitido o protegido

**En la práctica.** Según el manual de la FHWA (§4.3), en el giro permitido el conductor debe ceder el paso a los vehículos y peatones en conflicto, y se usa sobre todo con tráfico ligero a moderado y buena visibilidad; el giro solo protegido (con flecha verde) se reconoce como la operación más segura, pero la fase añadida aumenta el tiempo perdido del ciclo y puede aumentar la demora de los demás. Para elegir se miran el volumen que gira y el opuesto, el número de carriles opuestos, el ciclo, la velocidad opuesta, la visibilidad y el historial de choques (§4.3.6). La guía de intersecciones semaforizadas de la FHWA reporta, entre sus hallazgos, 46 % menos choques de giro izquierdo al añadir una fase protegida.

**Y en México.** La NOM-034-SCT2/SEDATU-2022 prevé el semáforo para giros protegidos, con flecha verde en la dirección del giro (numeral 8.4.1.5), y el semáforo en carril exclusivo para giros, con flechas roja, ámbar y verde (8.4.1.6). Dice que activar la señal de giro dentro de la secuencia depende de las condiciones de operación de la intersección y de lo que determine un estudio de ingeniería de tránsito. No da umbrales de volumen para elegir entre permitido y protegido.

**Lo que este juego simplifica.** La bahía de giro tiene el largo de toda la rama (nunca se desborda), no hay cambios de carril y el giro es permitido o protegido, sin modo mixto. El hueco crítico de cada conductor es un valor al azar entre 3,2 y 5,2 s que baja con la espera hasta 1,4 s; esos parámetros se calibraron para que el nivel tenga una decisión real por eje, no contra datos de campo.

**Comparación con el juego.** Hueco crítico: el juego usa 3,2 a 5,2 s y el texto dice «≈ 4 s». No se pudo abrir ninguna fuente con el valor del HCM (un resumen de buscador menciona 4,5 s, NO VERIFICADO), así que no se puede decir si coincide. Efecto de la fase protegida sobre el tiempo perdido: COINCIDE con el manual. El juego no modela el criterio de visibilidad ni el historial de choques. El costo de la flecha (20 de un presupuesto de 30) es ficticio.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 4 «Traffic Signal Design»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter4.htm): §4.3.1: «requires left-turning drivers to yield to the conflicting vehicle and pedestrian traffic streams»; «Permissive operation is primarily used when traffic is light to moderate and sight distance is adequate.» §4.3.2: «This type operation is recognized to provide the safest left-turn operation.»; «the added left-turn phase increases the lost time within the cycle length and may increase delay to the other movements.» §4.3.6: lista de factores.
- [verificada] [FHWA-HRT-04-091, «Signalized Intersections: Informational Guide», cap. 12](https://www.fhwa.dot.gov/publications/research/safety/04091/12.cfm): §12.1.1: «High volumes of opposing vehicles reduce the number of gaps available for a left-turn movement». Tabla 125, fila «Add protected left-turn (123)»: «56% estimated reduction in right-angle collisions» y «46% estimated reduction in left-turn collisions».
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.1.5: «Las señales luminosas deben ser roja, ámbar, verde y flecha verde en la dirección del giro»; «La activación de la señal de giro dentro de la secuencia semafórica depende de las condiciones específicas de la operación de la intersección y lo que determine un estudio de ingeniería de tránsito.» Numeral 8.4.1.6: «Las señales luminosas deben ser flecha roja, flecha ámbar y flecha verde, todas en la dirección del giro».
- [NO VERIFICADA] [TRB, Highway Capacity Manual (HCM), ediciones 2010 y 6.ª/7.ª (de pago; no hay texto abierto)](https://www.trb.org/publications/hcm6e.aspx): NO VERIFICADO. Hueco crítico (critical headway) del giro izquierdo permitido en el HCM; el valor de 4,5 s solo apareció en un resumen de buscador.

## Nivel 8: Cruce en T

**En la práctica.** No se encontró en los manuales abiertos una sección dedicada a las fases de un cruce en T. El manual de la FHWA solo lo menciona de paso: al hablar de fases partidas (§4.3.4) dice que cierto cruce «funcionaría casi como una T», y en §4.2.2 que un cruce usa normalmente de 2 a 8 fases según su complejidad. Lo demás que afirma el nivel (que las dos vueltas de la lateral no se cruzan y que bastan dos fases) sale de la geometría del propio juego, no de una fuente.

**Y en México.** Sin fuente verificada

**Lo que este juego simplifica.** Ramas O, E y S con dos fases (principal y lateral); la izquierda de la principal siempre es permitida, porque las flechas protegidas solo existen en cruces de cuatro ramas. Sin peatones ni cambios de carril, y con bahías que no se desbordan.

**Comparación con el juego.** No hay valores numéricos de una fuente con los que comparar. El reparto g ∝ y es el mismo criterio del nivel 2. La tabla de conflictos del juego sale de las trayectorias (dos que pasan a menos de 2,2 m), no de una norma.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 4 «Traffic Signal Design»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter4.htm): §4.3.4 (Split Phasing): «the intersection would function more nearly as a "T" intersection». §4.2.2: «2 to 8 phases are typically used». No hay sección propia sobre cruces en T.

## Nivel 9: Fase peatonal

**En la práctica.** El MUTCD (2009, §4E.06) recomienda que el intervalo de «camine» dure al menos 7 segundos (puede bajar a 4 s con pocos peatones) y que el tiempo de despeje alcance para cruzar a 3,5 ft/s (1,07 m/s); permite evaluar con hasta 4 ft/s (1,22 m/s). Las fuentes difieren: el manual de tiempos de la FHWA (FHWA-HOP-08-024), que se apoya en el MUTCD de 2003, dice que el MUTCD recomienda 4,0 ft/s. El mismo manual (§4.5) distingue la fase peatonal concurrente con el tráfico paralelo de la fase exclusiva («pedestrian scramble»), que dedica una fase adicional a todos los peatones.

**Y en México.** La Ley General de Movilidad y Seguridad Vial (art. 6) pone a las personas peatonas en el primer lugar de la jerarquía de la movilidad. La NOM-034-SCT2/SEDATU-2022 exige semáforo para peatones en todas las intersecciones semaforizadas de calles, con contador regresivo durante el verde (numeral 8.4.1.1), y pide que la programación del equipo de control dé prioridad de paso a peatones y vehículos no motorizados (8.8). La norma no fija una velocidad peatonal ni un tiempo mínimo de cruce.

**Lo que este juego simplifica.** Todos los peatones caminan a 1,2 m/s; quien espera más de 60 a 100 s cruza por su cuenta (se le suman 45 s de demora y no anula el nivel). El nivel no tiene giros a la izquierda y, como limitación conocida, el modo exclusivo es siempre el único seguro: la decisión la domina la seguridad, no la demora. El puntaje supone 1,4 personas por vehículo (supuesto declarado).

**Comparación con el juego.** Velocidad peatonal: el juego usa 1,2 m/s (world.ts). COINCIDE con los 4,0 ft/s (1,22 m/s) que cita ese manual y DIFIERE de los 3,5 ft/s (1,07 m/s) que recomienda el MUTCD 2009 para el despeje: el juego usa el valor más rápido, que da menos tiempo de cruce. «Camine» mínimo: el valor inicial del nivel (walk = 7 s) COINCIDE con el mínimo recomendado de 7 s; el control baja hasta 3 s, por debajo del mínimo de 4 s que admite el MUTCD. La fórmula de espera media (ciclo − caminar)²/(2·ciclo) del texto y la ocupación de 1,4 personas por coche NO se verificaron en ninguna fuente abierta.

**Fuentes.**

- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4E (secciones 4E.06 y 4E.08)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4e.htm): §4E.06 ¶07: «to travel at a walking speed of 3.5 feet per second to at least the far side of the traveled way»; ¶08: «A walking speed of up to 4 feet per second may be used to evaluate the sufficiency of the pedestrian clearance time»; ¶10: «a walking speed of less than 3.5 feet per second should be considered»; ¶11: «the walk interval should be at least 7 seconds in length»; ¶12: «walk intervals as short as 4 seconds may be used.»
- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 5 «Basic Signal Timing Procedure and Controller Parameters»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter5.htm): §5.3.3: «The MUTCD recommends a walking speed value of 4.0 feet per second (ft/s).» (el mismo capítulo se apoya en la edición anterior: «The 2003 MUTCD»); tabla 5-8: walk «7» s con volumen peatonal típico y ciclo corto.
- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 4 «Traffic Signal Design»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter4.htm): §4.5: «Pedestrian movements are typically served concurrently with the adjacent through movement phase at an intersection.»; «an exclusive pedestrian phase dedicates an additional phase for the exclusive use of all pedestrians» (también llamada «pedestrian scramble»).
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 6: jerarquía de la movilidad, «I. Personas peatonas, con un enfoque equitativo y diferenciado en razón de género, personas con discapacidad y movilidad limitada;» … «V. Personas usuarias de vehículos motorizados particulares.»
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.1.1: «Todas las intersecciones semaforizadas en calles deben contar con estas características y cuando se requiera, con el botón de solicitud de paso peatonal.»; «Cuando se active la fase verde, debe aparecer un contador regresivo en color ámbar». Numeral 8.8: «la programación debe ajustarse de tal forma que otorgue prioridad de paso a peatones y vehículos no motorizados». En el capítulo 8 de la norma no aparece ninguna duración (ni de ámbar, ni de todo-rojo, ni de ciclo) ni una velocidad peatonal: remite al «manual» para los detalles.
- [NO VERIFICADA] [TRB, Highway Capacity Manual (HCM), ediciones 2010 y 6.ª/7.ª (de pago; no hay texto abierto)](https://www.trb.org/publications/hcm6e.aspx): NO VERIFICADO. Fórmula de demora peatonal (C − g)²/(2C) que cita el texto del nivel.

## Nivel 11: Prioridad al autobús

**En la práctica.** El manual de la FHWA (cap. 9) distingue la prioridad de la preemption: la prioridad altera la operación normal acortando o alargando fases (recorte del rojo o extensión del verde) y no se salta las fases de la calle transversal, aunque cambia su duración. El MUTCD (§4D.27) prohíbe acortar u omitir el amarillo y el todo-rojo durante la prioridad. Una guía de la región de Boston (CTPS, 2018) reporta topes muy distintos entre ciudades (una reasigna hasta 35 s y otra solo 10 s) y, en los corredores de una agencia, reducciones de 5,5 a 8 % del tiempo de viaje en hora pico.

**Y en México.** La Ley General de Movilidad y Seguridad Vial (art. 6) coloca a las personas usuarias del transporte público en el tercer lugar de la jerarquía de la movilidad, por encima de los vehículos particulares. La NOM-034-SCT2/SEDATU-2022 prevé un semáforo propio para vehículos de transporte público en calles con carriles exclusivos, con símbolos blancos de barra (numeral 8.4.1.3). Ninguna de las dos habla de prioridad semafórica activa (extender o adelantar el verde).

**Lo que este juego simplifica.** El autobús se detecta entre 6 y 75 m de la línea de alto y recibe prioridad siempre, no solo cuando va tarde. Hay una sola parada por carril, sin bahías de varias plazas ni adelantamiento, y el carril exclusivo de autobús se retiró porque el modelo enseñaba lo contrario de la práctica. Las ocupaciones (30 personas por autobús y 1,4 por coche) son supuestos.

**Comparación con el juego.** Topes: el juego usa extensión de 10 s y recorte de 12 s por defecto (controles de 0 a 20 y de 0 a 25 s); el manual de la FHWA no da cifras y la guía de Boston cita 10 s y 35 s en dos ciudades: los valores del juego están en ese orden, sin ser una norma. Amarillo y todo-rojo nunca se saltan: COINCIDE con el MUTCD. Distancia de detección: el código detecta de 6 a 75 m, pero el texto de «Aprende» dice «60 a 70 m»: DIFIEREN entre sí y ninguna se comparó con una fuente.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 9 «Advanced Signal Timing Topics» (preemption y prioridad)](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter9.htm): §9.1.1: la prioridad «alters the existing signal operations to shorten or extend phase time settings». §9.1.4: «reducing the red time (red truncation) or extending the green time (green extension)»; «side-street phases would not be skipped, although the timing of these phases is likely to be altered». No da límites numéricos.
- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4D (secciones 4D.26 y 4D.27)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4d.htm): §4D.27 (priority control): «The shortening or omission of any yellow change interval, and of any red clearance interval that follows, shall not be permitted.»; «The shortening or omission of any pedestrian change interval shall not be permitted.»
- [verificada] [CTPS / Boston Region MPO, «Transit Signal Priority in the Boston Region: A Guidebook» (2018)](https://ctps.org/data/html/studies/transit/TSP-Guidebook/TSP-Guidebook.html): Cap. 1: «The purpose of TSP is to reduce delays to transit vehicles at traffic signals.»; «a 5.5 to 8 percent reduction in travel time along the corridors during the peak hour.» Cap. 5: «Cambridge reallocates up to 35 seconds for transit priority phases—Boston, only 10 seconds.»; «Some TSP systems grant priority only to vehicles that are running late».
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 6, fracc. III: «Personas usuarias y prestadoras del servicio de transporte público de pasajeros, con un enfoque equitativo pero diferenciado;» (antes de la fracc. V, vehículos motorizados particulares).
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.1.3: «Semáforo para vehículos de transporte público de pasajeros: regula el tránsito de vehículos de transporte público de pasajeros en calles que cuentan con carriles exclusivos para autobuses, tranvías o tren ligero.»; «Señal luminosa siga: símbolo de barra en posición vertical en color blanco».
- [NO VERIFICADA] [NACTO, Transit Street Design Guide, «Active Transit Signal Priority»](https://nacto.org/publication/transit-street-design-guide/intersections/signals-operations/active-transit-signal-priority/): NO VERIFICADO. El sitio respondió 403; no se leyó.

## Nivel 12: Ambulancia: prioridad a emergencias

**En la práctica.** El manual de la FHWA (§9.1.1) define la preemption como la transferencia de la operación normal del semáforo a un modo especial de control. El MUTCD (2009, §4D.27) es tajante: al entrar en preemption el amarillo y el todo-rojo que le sigue no se deben acortar ni omitir; lo que sí se permite acortar u omitir son los intervalos peatonales.

**Y en México.** La Ley General de Movilidad y Seguridad Vial (art. 6, último párrafo) ordena que los reglamentos de los tres órdenes de gobierno establezcan el uso prioritario de la vía para los vehículos de emergencia cuando la situación lo requiera. La NOM-034-SCT2/SEDATU-2022 prevé un botón de solicitud de paso vehicular para activar una fase en intersecciones donde hay que ceder el paso a vehículos de transporte público, de carga o de emergencia (numeral 8.5.3.2). Ninguna de las dos describe la preemption automática por detección.

**Lo que este juego simplifica.** Las ambulancias llegan en instantes fijos de la corrida y el jugador responde con el plan (encender la preemption, elegir el ciclo), no con clics en vivo. La detección es a 110 m con topes fijos de 25 s de extensión y 40 s de recorte, y el nivel no tiene peatones. El puntaje (demora de vehículos + 2 × demora de ambulancias) es una regla del juego.

**Comparación con el juego.** Amarillo y todo-rojo nunca se saltan durante la preemption: COINCIDE con el MUTCD §4D.27 (hay una prueba en el repositorio). Distancia de detección: el código usa 110 m y el texto dice «unos 100 m»; ninguna fuente abierta dio una distancia con la que comparar. Los topes de 25 y 40 s son del juego, sin fuente.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 9 «Advanced Signal Timing Topics» (preemption y prioridad)](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter9.htm): §9.1.1: «the transfer of normal operation of a traffic control signal to a special control mode of operation». §9.1.2: «The yellow and all-red vehicle clearance interval shall not be shortened or omitted.»; «Pedestrian walk or clearance intervals may be shortened or omitted.»
- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4D (secciones 4D.26 y 4D.27)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4d.htm): §4D.27: «The yellow change interval, and any red clearance interval that follows, shall not be shortened or omitted.»; «The shortening or omission of any pedestrian walk interval and/or pedestrian change interval shall be permitted.»
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 6, último párrafo: «Las autoridades de los tres órdenes de gobierno establecerán en sus respectivos reglamentos el uso prioritario de la vía a vehículos que presten servicios de emergencia, cuando la situación así lo requiera.»
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.5.3.2: «Botón de solicitud de paso vehicular: permite a los conductores activar la fase semafórica para realizar el cruce o incorporarse a un flujo vehicular, en intersecciones donde se requiera ceder el paso a vehículos de transporte público de pasajeros, transporte de carga o emergencia.»

## Nivel 13: Evento masivo: salida de estadio

**En la práctica.** El manual de la FHWA para eventos especiales planeados (cap. 6) pide que existan planes de tiempos de semáforo para una gama de escenarios de contingencia, que favorezcan los movimientos de la calle principal o de la secundaria según haga falta. Entre las opciones menciona elegir un plan existente con un ciclo más largo. También dice que, salvo casos aislados, los agentes de tránsito no deberían operar los semáforos a mano el día del evento, porque un semáforo manual no sigue un plan.

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (numeral 8.3) pide ubicar señales de mensaje cambiable antes de los sitios de congestionamiento recurrente o donde se advierta de un evento, y pone como ejemplo los equipamientos para eventos masivos. La norma no habla de planes de semáforo para eventos.

**Lo que este juego simplifica.** Un solo cruce con tres periodos de 5 minutos (antes, durante y después) y un reparto para cada uno, con el mismo ciclo en los tres. No hay red, estacionamientos, peatones ni desvíos. El presupuesto (50), el costo del controlador actuado (40) y el flujo del evento (900 veh/h por rama) son datos ficticios o de ejemplo.

**Comparación con el juego.** No hay valores numéricos de la fuente con los que comparar. La idea de tener planes preparados por escenario COINCIDE; la opción de alargar el ciclo durante el evento no está en el nivel (el ciclo es único).

**Fuentes.**

- [verificada] [FHWA, «Managing Travel for Planned Special Events» (FHWA-OP-04-010), cap. 6, pág. 7 «Traffic Control Plan»](https://ops.fhwa.dot.gov/publications/fhwaop04010/chapter6_07.htm): «Traffic signal timing plans should exist for a range of contingency scenarios that prioritize either major street or minor street traffic movements.»; entre los métodos: «selecting an existing plan with a longer cycle length»; «Except in isolated cases, traffic control officers should not manually control traffic signals on the day-of-event.»
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.3, lineamientos de ubicación de señales de mensaje cambiable/variable: «Antes de sitios de congestionamiento recurrente o cuando se advierta de un evento, tales como: equipamientos para eventos masivos». No menciona planes de semáforo.

## Nivel 14: Glorieta o semáforo

**En la práctica.** Un informe de la FHWA de 2015 que evaluó los modelos de capacidad de glorietas para el Highway Capacity Manual recomienda, para la entrada de una glorieta de un carril, el modelo c = 1 380 · e^(−0,00102 · vc), con vc el flujo que circula frente a la entrada; es la misma fórmula que cita el nivel. El informe concluye que los modelos del HCM 2010 subestimaban la capacidad con los datos nuevos. También muestra que el hueco crítico medido varía mucho entre lugares: 5,1 s en el estudio nacional NCHRP 572 y entre 2,5 y 5,5 s en otros estudios locales.

**Y en México.** Sin fuente verificada

**Lo que este juego simplifica.** La glorieta tiene un solo carril de circulación y de entrada, una sola isla, entradas rectas (sin deflexión) y no tiene peatones ni bicicletas. Su capacidad no se calibró contra la fórmula del HCM: el nivel la cita en «Aprende», pero la simulación no la usa. Las entradas forzadas no cuentan como riesgo: el costo de una glorieta saturada es solo la demora.

**Comparación con el juego.** Fórmula 1 380·e^(−0,00102·vc): COINCIDE con el modelo recomendado en FHWA-SA-15-070 (no se pudo abrir el HCM 6.ª edición para confirmar que quedó igual). Hueco crítico: el juego usa 3,6 s de referencia (CAR.ringNeed, baja con la espera) y el texto dice «≈ 4 s»; el estudio nacional NCHRP 572 da 5,1 s y otros estudios locales de 2,5 a 5,5 s: el valor del juego es MENOR que el nacional y cae dentro del rango observado. La capacidad simulada no se comparó con la fórmula.

**Fuentes.**

- [verificada] [FHWA-SA-15-070, «Assessment of Roundabout Capacity Models for the Highway Capacity Manual» (2015)](https://rosap.ntl.bts.gov/view/dot/49387/dot_49387_DS1.pdf): Tabla 21 (modelos recomendados), Single Lane: «ve = 1380 exp (-0.00102 * vc)». «The HCM 2010 models generally underestimate capacities based on the new set of data.» Tabla 1 (glorietas de un carril): critical headway «5.1» s y follow-up «3.2» s en NCHRP Report 572; otros estudios, de 2,5–2,6 a 4,8–5,5 s. (Texto extraído del PDF descargado.)
- [NO VERIFICADA] [TRB, Highway Capacity Manual (HCM), ediciones 2010 y 6.ª/7.ª (de pago; no hay texto abierto)](https://www.trb.org/publications/hcm6e.aspx): NO VERIFICADO. Ecuación de capacidad de glorietas de un carril en el HCM 6.ª edición (cap. 22) y en el HCM 2010; en el informe de la FHWA la ecuación del HCM 2010 es una imagen y no se pudo leer.
- [NO VERIFICADA] [NCHRP Research Report 1043, «Guide for Roundabouts» (National Academies Press)](https://nap.nationalacademies.org/read/27043/chapter/12): NO VERIFICADO. El sitio respondió 403; no se leyó.
- [NO VERIFICADA] [FHWA, Proven Safety Countermeasures: Roundabouts](https://highways.dot.gov/safety/proven-safety-countermeasures/roundabouts): NO VERIFICADO. El sitio respondió 403; no se usa ninguna cifra de seguridad de glorietas.

## Nivel 15: Onda verde: tres cruces

**En la práctica.** El manual de la FHWA (cap. 6) define el desfase (offset) como la relación de tiempo, en segundos o en porcentaje del ciclo, entre las fases coordinadas y una referencia maestra, y exige que el ciclo sea el mismo en todos los cruces del plan de coordinación. Recoge la guía del MUTCD de coordinar los semáforos que estén a menos de 800 m entre sí en un corredor, y dice que los desfases deben considerar la velocidad de viaje y la distancia entre cruces. Su ejemplo: a 30 mph un vehículo tarda 30 s en llegar al siguiente semáforo a un cuarto de milla, es decir, medio ciclo.

**Y en México.** La NOM-034-SCT2/SEDATU-2022 pide que el estudio de ingeniería de tránsito de un semáforo incluya la distancia a los semáforos más cercanos (numeral 8.4.3) y que los equipos de control reciban información en tiempo real de detectores, de otros equipos de control o de un centro de control (8.8). La Ley General de Movilidad y Seguridad Vial (art. 49, fracc. III) limita a 50 km/h las avenidas primarias sin acceso controlado: es la velocidad de avance (13,9 m/s) con la que el juego calcula el desfase. Ninguna de las dos da un método de coordinación.

**Lo que este juego simplifica.** El pelotón no se dispersa en el tramo: todos viajan a la misma velocidad libre, mientras que en la realidad el pelotón se abre con la distancia. Los vehículos no giran hacia otro cruce (las ramas N y S solo reciben llegadas propias). Son tres cruces iguales en fila; no hay red 2×2 ni control adaptativo en red.

**Comparación con el juego.** Mismo ciclo en todos los cruces: COINCIDE (los tres comparten el control cycle). Desfase ≈ distancia ÷ velocidad: el juego usa ≈ 240 m ÷ 13,9 m/s ≈ 17 s; el manual no da una fórmula general pero su ejemplo (30 s de viaje = medio ciclo de 60 s) es el mismo cálculo y es coherente con la frase del nivel de que ambos sentidos solo coinciden si el ciclo ronda el doble del tiempo de viaje. Separación: 240 m está muy por debajo de los 800 m bajo los que el manual recomienda coordinar.

**Fuentes.**

- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 6 «Coordination»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter6.htm): §6.1: Coordination: «The ability to synchronize multiple intersections to enhance the operation of one or more directional movements in a system.» §6.3.4: «The term offset defines the time relationship, expressed in either seconds or as a percent of the cycle length,». §6.3.1: «Cycle lengths must be the same for all intersections in the coordination plan». §6.2: «The MUTCD provides the guidance that traffic signals within 800 meters (0.5 miles) of each other along a corridor should be coordinated unless operating on different cycle lengths.» §6.6.2: «a vehicle traveling at 30 miles per hour would reach the next 1/4-mile signal in 30 seconds, or half of a cycle length.» §6.6.4: «Offsets should consider the actual or desired travel speed between intersections, distance between» cruces.
- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.4.3: el plano del estudio debe mostrar, entre otros, «la distancia de los semáforos más cercanos». Numeral 8.8: «los equipos de control deben ser alimentados con información en tiempo real, suministrada por detectores, otros equipos de control, o por parte de un centro de control».
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 49, fracc. III, inciso d): «50 km/h en avenidas primarias sin acceso controlado.»

## Nivel 16: Cruce escolar

**En la práctica.** El MUTCD (2009, §4C.06) pide considerar un semáforo en un cruce escolar cuando, en el periodo en que cruzan los escolares, hay menos huecos adecuados en el tráfico que minutos en ese periodo y cruzan al menos 20 escolares en la hora de mayor uso; si se instala en una intersección, debería ser actuado e incluir detección de peatones. El manual de la FHWA (tabla 5-8) sugiere un intervalo de «camine» de 10 a 15 s en zonas de mucho peatón, como escuelas. Sobre la velocidad hay dos cifras: el MUTCD 2009 usa 3,5 ft/s (1,07 m/s) y pide considerar menos donde cruzan habitualmente peatones más lentos; el manual de la FHWA, que se apoya en el MUTCD de 2003, cita 4,0 ft/s (1,22 m/s).

**Y en México.** La NOM-034-SCT2/SEDATU-2022 (numeral 8.5.3.1) dice que el botón de solicitud de paso peatonal se debe usar en cruces con baja afluencia o donde los usuarios se concentran en un horario definido, para que la fase verde peatonal inicie solo cuando se requiere: es justo el caso de este nivel. La Ley General de Movilidad y Seguridad Vial (art. 49, fracc. III, inciso b) limita la velocidad a 20 km/h en entornos escolares sobre vías secundarias y calles terciarias, y hasta 30 km/h sobre vías primarias y carreteras. La norma también incluye la marca M-11.5 para identificar el cruce de escolares.

**Lo que este juego simplifica.** La demanda peatonal (de ejemplo) tiene dos ventanas de 2 minutos con 1 400 personas/h por cruce y 120 el resto del tiempo. Con «botón», la fase exclusiva se salta completa si no hay nadie esperando; no se modela el botón físico ni a quien no lo oprime. La mejora que mide el juego es de ≈ 10 %, y en Profesional el mejor plan hallado no usa fase exclusiva.

**Comparación con el juego.** Velocidad peatonal: el texto de «Aprende» dice que para niños se usa 1,0 m/s o menos, pero el código usa 1,2 m/s para todos los peatones también en este nivel (world.ts, tiempo de cruce = ancho ÷ 1,2): DIFIEREN texto y código; ninguna fuente leída da una cifra para niños (el MUTCD 2009 solo pide considerar menos de 1,07 m/s). Velocidad de los vehículos: en el juego llegan a 13,9 m/s (50 km/h); la ley mexicana limita los entornos escolares a 20 o 30 km/h: DIFIERE, el juego no modela zona de velocidad reducida. Fase peatonal: pedGreen = 14 s en este nivel, dentro del rango de 10 a 15 s de «camine» que sugiere el manual para escuelas (no son el mismo intervalo: la fase del juego incluye caminar y despejar). Botón a demanda: COINCIDE con el uso que describe la NOM-034. El juego no tiene ciclovía.

**Fuentes.**

- [verificada] [NOM-034-SCT2/SEDATU-2022, «Señalización y dispositivos viales para calles y carreteras» (texto completo en el DOF, incluido el capítulo 8)](https://dof.gob.mx/nota_detalle_popup.php?codigo=5702233): Numeral 8.5.3.1: «Este dispositivo se debe utilizar en los cruces peatonales con baja afluencia de usuarios o aquellos en los que se concentran en un horario definido, a efecto de que se inicie una fase verde peatonal solo cuando es requerida.» Numeral 5.13.5 (M-11.5): «indica a los conductores de vehículos la proximidad de un cruce de escolares y se coloca en las calles dentro del área de influencia de la zona escolar». Numeral 8.4.3: los peatones se clasifican en «menores de trece (13) años» cuando los niños necesitan consideración especial.
- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4C (sección 4C.06, Warrant 5 «School Crossing»)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4c.htm): §4C.06 ¶02: «the number of adequate gaps … in the traffic stream during the period when the schoolchildren are using the crossing is less than … the number of minutes in the same period (see Section 7A.03) … and there are a minimum of 20 schoolchildren during the highest crossing hour.» ¶05: «should be traffic-actuated, and should include pedestrian detection.»; en cruces fuera de intersección «should be pedestrian-actuated.»
- [verificada] [FHWA, MUTCD edición 2009, Parte 7, cap. 7A (zonas escolares)](https://mutcd.fhwa.dot.gov/htm/2009/part7/part7a.htm): §7A.03 ¶01: «When the delay between the occurrences of adequate gaps becomes excessive, students might become impatient»; «the creation of sufficient gaps needs to be considered to accommodate the crossing demand.» §7A.02: «School walk routes should be planned to take advantage of existing traffic controls.»
- [verificada] [FHWA, Traffic Signal Timing Manual, cap. 5 «Basic Signal Timing Procedure and Controller Parameters»](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter5.htm): §5.3.3, tabla 5-8: «High pedestrian volume areas (e.g., school, central business district, sports venues, etc.)»: walk «10 to 15» s. §5.3.3: «The MUTCD recommends a walking speed value of 4.0 feet per second (ft/s).» (el manual se apoya en el MUTCD de 2003).
- [verificada] [FHWA, MUTCD edición 2009, Parte 4, cap. 4E (secciones 4E.06 y 4E.08)](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4e.htm): §4E.06 ¶10: «Where pedestrians who walk slower than 3.5 feet per second, or pedestrians who use wheelchairs, routinely use the crosswalk … a walking speed of less than 3.5 feet per second should be considered». §4E.08 ¶01: «Pedestrian detectors may be pushbuttons or passive detection devices.»
- [verificada] [Ley General de Movilidad y Seguridad Vial (texto vigente, última reforma DOF 29-12-2023), Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGMSV.pdf): Art. 49, fracc. III, inciso b): «20 km/h en zonas y entornos escolares en vías secundarias y calles terciarias; y hasta 30 km/h en zonas y entornos escolares en vías primarias y carreteras.»

## Pendientes / No verificado

- Manual de Señalización y Dispositivos para el Control del Tránsito en Calles y Carreteras (SICT): NO VERIFICADO. La NOM-034 remite a «el manual» para los detalles (flechas, pictogramas, botones) y es donde podrían estar los tiempos; el PDF del DOF pesa más de 10 MB y la herramienta no lo descarga (https://dof.gob.mx/2024/SICT/manual_de_senalizacion_carreteras.pdf). El manual de SEMOVI CDMX cortó la conexión. Es el pendiente más importante para «Y en México».
- NOM-034-SCT2/SEDATU-2022: el capítulo 8 se leyó completo en la página del DOF. No contiene duraciones de ámbar, todo-rojo o ciclo, ni velocidad peatonal, ni reglas de coordinación, prioridad activa o glorietas (las glorietas solo aparecen en señales informativas). Por eso «Y en México» describe qué exige la norma, no valores numéricos.
- Highway Capacity Manual (HCM): no hay texto abierto. Lo que se dice del HCM viene de documentos de la FHWA que lo citan (4 s de tiempo perdido por fase; modelo de glorietas). Quedan sin verificar: hueco crítico del giro izquierdo permitido (nivel 7; 4,5 s solo en un resumen de buscador), fórmula de demora peatonal (nivel 9) y la ecuación de glorietas tal como quedó en la 6.ª edición (nivel 14).
- Sitios que respondieron 403 y no se leyeron: nap.nationalacademies.org (NCHRP 1043 y TCRP), nacto.org, highways.dot.gov (seguridad de glorietas), itskrs.its.dot.gov. No se insistió ni se cambió el identificador del navegador.
- MUTCD: las citas son de la edición 2009 (HTML). De la 11.ª edición (2023) solo se comprobó que el amarillo sigue en 3 a 6 s (§4F.17); el resto del PDF no dio texto legible, así que no se sabe si cambió la velocidad peatonal o la numeración de preemption.
- Velocidad peatonal: dos fuentes difieren (4,0 ft/s en el manual FHWA-HOP-08-024, que se apoya en el MUTCD de 2003; 3,5 ft/s en el MUTCD 2009). El juego usa 1,2 m/s, el valor antiguo.
- Nivel 4, texto actual de «Aprende»: dice que todos los planes por hora comparten el mismo ciclo. La fuente dice que los semáforos no operan con el mismo ciclo a todas horas; lo que debe ser común es el ciclo de los cruces coordinados dentro de un mismo plan. Frase por corregir.
- Nivel 6, texto actual: «Máximo ≈ 1,5 a 2 veces» el verde de tiempo fijo. La fuente dice 1,25 a 1,50 (hasta 1,7 con poco volumen). Frase por corregir.
- Nivel 9: el control «walk» baja hasta 3 s (el MUTCD admite 4 s como mínimo). La fórmula de espera media y la ocupación de 1,4 personas por coche no tienen fuente.
- Nivel 11: el texto dice que el autobús se detecta «60 a 70 m antes» y el código detecta de 6 a 75 m. Nivel 12: el texto dice «unos 100 m» y el código usa 110 m. Ninguna distancia tiene fuente.
- Nivel 14: el texto atribuye la fórmula al «HCM» (verificada solo en el informe de la FHWA que la recomienda) y dice hueco crítico ≈ 4 s; el código usa 3,6 s y el estudio nacional citado da 5,1 s. La simulación no usa la fórmula.
- Nivel 16: el texto dice 1,0 m/s para niños y el código usa 1,2 m/s; los vehículos circulan a 50 km/h en un entorno escolar, donde la LGMSV limita a 20 o 30 km/h.
- Niveles con «Sin fuente verificada» en México: 4, 6, 8 y 14. En los demás, la fuente mexicana describe el dispositivo o el marco legal; ninguna da un método de cálculo.
- Nivel 8 (cruce en T): no se encontró ninguna fuente abierta con una sección propia; el respaldo es una mención de paso. Es el nivel con peor respaldo.
- Método: las páginas HTML se consultaron primero con una herramienta que resume y después se descargaron tal cual; las citas entre «» de las fuentes verificadas se buscaron una por una en el texto descargado. Los PDF (LGMSV, FHWA-SA-15-070, MUTCD 11.ª ed.) se leyeron del archivo descargado con un extractor propio. Las cifras convertidas a unidades métricas son conversiones hechas aquí.
