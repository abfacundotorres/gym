# Decisiones y supuestos

Acordadas con Facu el 08/11/2026 antes de arrancar. Las nuevas se agregan al final.

## Motor

**D-01. Peso de trabajo.** Es el mayor peso con series W válidas en la exposición.
Las series W a pesos menores (pirámide/rampa) cuentan para volumen, no para progresión.
`targetSets` se cuenta solo al peso de trabajo; si no llega → "sin datos suficientes".
El objetivo siguiente es completar `targetSets` al peso de trabajo.

**D-02. Incremento mayor al 10 %.** Si subir un `increment` implica más del 10 % de la carga
(p. ej. vuelos 12.5→15), se pasa a progresión por reps extendida: el objetivo sigue sumando
reps por encima de `max` hasta `max + 3`. Al llegar, se muestra "listo para subir (+X %),
confirmá vos" sin prellenar el peso. El motor nunca prellena un salto > 10 %.

**D-03. Confianza.** `baja` → excluida de progresión (badge). `media` → cuenta, con badge
"dato inferido". Sin campo → alta.

**D-04. Series W con `reps: null`.** Cuentan para volumen; nunca para progresión, e1RM ni PRs.

**D-05. Deload anticipado (a).** Se dispara si ≥40 % de los ejercicios del mesociclo están
estancados (3 exposiciones sin mejora, §6.4) **o** con regresión de e1RM en las últimas 2.

**D-07. e1RM sobre carga comparable.** Barras: total = `barKg + 2 × por lado`. Máquinas `per_side`
sin peso de carro conocido: `2 × por lado` (escala relativa, solo se compara dentro de la variante).
`bricks`: ladrillos × `kgPerBrick`. Motivo: Epley no conserva el orden entre series si se omite un offset fijo.

## Datos

**D-06. Privacidad.** `seed.json` no se commitea ni va en el bundle (GitHub Pages es público).
El onboarding lo importa con un selector de archivo.

**D-08. Mesociclo inicial.** El seed no trae mesociclos. Se crea uno que arranca el lunes
19/10/2026 (5 + 1 semanas), editable.

**D-09. Correcciones al catálogo del seed** (aplicadas en código al importar, el archivo queda tal cual):
- `ohp_machine`: confirmado peso **por lado**; sin peso base conocido.
- `rear_delt_machine`: es con **mancuernas, peso por mano** → `unit: per_hand`,
  nombre "Deltoide posterior (mancuernas)". Se mantiene el id para no romper referencias.
- `leg_extension`: no existen medios ladrillos (incremento 1). La aproximación de 6.5 del 03/11
  se importa como está, marcada como dato dudoso (no afecta nada: las aproximaciones no cuentan).

**D-10. Cardio.** `unit: minutes` (falta en `units` del seed). Se guarda como una serie con
`minutes`; no suma volumen.

**D-11. Rest-pause sin `repsBeforePause`** (remo y jalón 02/11, rumano 29/10): excluidas de
progresión, cuentan como 1 serie de volumen. El `rp` del femoral 27/10 (5 min de pausa) se
importa igual, excluido por la misma regla.

## Infra

**D-12. Base y router.** `BASE` por variable de entorno (Pages usa `/<repo>/`). HashRouter, así
el hosting estático no necesita reescrituras.

**D-13. CSP.** Meta tag inyectada solo en build (en dev, Vite usa scripts inline y websocket).
El SW se registra desde código (`injectRegister: null`) para no necesitar scripts inline.

## H1

**D-14. Fixture de tests.** Como `seed.json` no se commitea, los tests usan
`src/data/__fixtures__/seed.fixture.json`: catálogo y plan completos + las 6 sesiones que necesitan
los tests de H1/H3/H4. Si `seed.json` está en la raíz, un test extra valida el archivo real (solo local).

**D-15. Import unificado.** Un solo botón acepta tanto `seed.json` como un backup; siempre valida con zod
y muestra la vista previa (nuevos / cambian / se borran) antes de aplicar. Mezclar = upsert por id,
gana el archivo, no borra nada. Reemplazar = borra todo y carga el archivo.

**D-16. Último backup.** Se registra al exportar JSON (el CSV no cuenta como backup porque no se puede reimportar).
El aviso aparece en Hoy si pasaron más de 7 días y hay sesiones registradas en la app después del último backup.
Las sesiones del seed no disparan el aviso.

## H2

**D-17. Prellenado provisorio.** Hasta H3, el objetivo de cada serie es "repetir la última vez"
(serie efectiva i ↔ serie i, sin drops; en rest-pause, las reps antes de la pausa). H3 lo reemplaza
por la doble progresión. Sin historial: peso vacío, reps = mínimo del rango.

**D-18. Orden de la sesión.** Los ejercicios opcionales (escalador) van al final. Se puede empezar
cualquier día del plan desde "Hacer otro día"; la fecha de la sesión es la del dispositivo.

**D-19. Temporizador.** Arranca solo con series efectivas (no con aproximaciones ni cardio) y usa
`restSec` del ejercicio (override por ejercicio en Ajustes). El estado vive en `localStorage`
(conveniencia por dispositivo): sobrevive a bloqueo y recarga. Con la pantalla bloqueada el navegador
congela la página: la vibración/beep/notificación suenan al volver, no exactamente a tiempo. Una alarma
puntual con pantalla bloqueada necesitaría push desde un servidor (fuera de alcance).

**D-20. Rest-pause en el editor.** Al marcar rest-pause, "reps antes de la pausa" arranca igual a
las reps cargadas; se ajusta para abajo.

**D-21. Saltear** solo está disponible si el ejercicio no tiene series registradas.

## H3

**D-22. "La última vez" para progresión** es la exposición más reciente de la variante, sin buscar
hacia atrás otra "mejor" si esa no sirve. Si la última no tiene `targetSets` series válidas al peso de
trabajo → "Sin datos suficientes": se prellena el peso de trabajo (o el más alto registrado, como
referencia) y no se sugiere subir. Por eso el press plano hoy dice "sin datos suficientes" (2/11 = rebote/asistida).

**D-23. Objetivo con pocas series.** Si la última vez hubo menos series que las planificadas, las que
faltan toman el objetivo de la última serie disponible.

**D-24. Aviso de fatiga** (≥2 series válidas bajo el mínimo en dos exposiciones seguidas): se muestra
como texto, no cambia el peso sugerido. Bajar 5-10 % lo decidís vos.

**D-25. PRs.** Por variante, solo sobre series válidas, contra todas las exposiciones anteriores.
e1RM: mejor que cualquier serie previa. Reps: más reps que nunca a ese peso exacto. La primera
exposición nunca es PR.

**D-26. Estancamiento.** Hacen falta ≥4 exposiciones con datos válidos (una base + 3). Una exposición
"mejora" si supera el mejor e1RM previo o las reps al peso de trabajo superan la mejor previa a ese mismo
peso. Volver a un número ya hecho no cuenta como mejora. Regresión: e1RM bajó en cada una de las últimas 2.

**D-27. Aproximaciones.** heavy con barra: barra sola ×12, ~50 % ×8, ~70 % ×5, ~85 % ×3 (se muestra
"2-3"), porcentajes sobre la carga total y convertidos a "por lado". Sin barra: la primera es ~30 %
(mínimo un incremento). Se descartan duplicadas y las ≥ peso de trabajo. Si la última vez hubo
aproximaciones, se reusan escaladas por la relación de cargas totales; la barra sola sigue siendo barra
sola. Se registran con un toque.

**D-28. Gráficos.** Dos gráficos separados (e1RM y reps totales), sin eje doble. e1RM en kg comparables
(D-07). Color de serie validado contra la superficie oscura.

## H4

**D-29. Las sesiones de deload no son base de progresión.** Se excluyen de "la última vez" para el motor,
de PRs, tendencias y del promedio de volumen de la revisión. Sí cuentan para el volumen semanal.
Una sesión queda marcada `deload: true` si se empieza en semana de deload.

**D-30. Deload.** Series = la mitad redondeada para arriba, mínimo 2 (3→2, 4→2, 5→3). Carga −10 % de
la carga comparable, redondeada al incremento; si el redondeo no baja nada, baja un incremento. Objetivo
de reps: el que daría la progresión normal. Sin chips de rest-pause ni drop. Se eligió "−10 %" y no
"misma carga con RIR ≥3".

**D-31. Deload adelantado.** "Deload esta semana" fija `deloadFrom` = lunes de la semana actual; el
mesociclo termina al final del deload. Se puede deshacer desde Editar.

**D-32. Deload sugerido.** Se evalúa solo en semanas de acumulación, sobre los ejercicios del plan (sin
cardio) con tendencia evaluable. (a) ≥40 % estancados o en baja; (b) readiness promedio ≤2,5 en las
últimas 3 sesiones que lo registraron; (c) botón "Me siento quemado". "Ahora no" lo oculta hasta el lunes
siguiente (guardado en la base, viaja en el backup); (c) se puede volver a pedir igual.

**D-33. Revisión de fin de mesociclo.** Disponible siempre (vista previa mientras dura). Propone:
rotar a la primera alternativa de la misma familia los ejercicios estancados o en baja; ±1 serie por
músculo fuera del rango (promedio semanal en acumulación), sobre el ejercicio del plan con ese músculo
como primario y menos series (si falta) o más series (si sobra), entre 2 y 6. Cada propuesta se puede
destildar. "Empezar el siguiente" cierra el mesociclo, aplica el plan y abre uno nuevo el lunes posterior
al final (o el lunes de esta semana si ya pasó).

**D-34. Calendario.** Tira semanal en Hoy (lun-dom). Un día planificado, sin sesión y no futuro se marca
o desmarca como salteado con un toque. No corre el plan ni afecta cálculos.

**D-35. Rangos de volumen.** Editables por músculo en Ajustes. Con los rangos por defecto (10-20) y el
plan actual, casi todos los músculos quedan por debajo; ver nota en el resumen de H4.

## H5

**D-36. Ocupado → alternativa.** Opciones: primero las alternativas del plan, después el resto de la
familia (sin archivadas). Si el ejercicio no tiene series, se reemplaza; si ya tiene, la variante se
agrega a continuación. El registro queda bajo la variante nueva con `swappedFrom` (para el resumen y
para contar contra el plan).

**D-37. Variante sin historial.** No se prellena peso. Se muestra el último peso de trabajo de otra
variante de la familia como "referencia de familia, no equivalente".

**D-38. Rotación sugerida.** En la revisión de fin de mesociclo, además de rotar los estancados (tildado
por defecto), se ofrece rotar cualquier ejercicio con alternativa de la misma familia, destildado: un
toque para aceptar.

**D-39. Ejercicios.** Se puede editar nombre, familia, unidad, barra/carro, rango, incremento, descanso,
aproximaciones, músculos y nota de seguridad; crear una variante (copia sin historial, id derivado del
nombre) y archivar. Cambiar la unidad no convierte pesos ya registrados (se avisa). Los ejercicios no se
borran: se archivan, para no romper el historial.

**D-40. Tema.** Oscuro por defecto. El claro redefine los tokens y la escala de grises/estados por CSS
(mismas clases). La preferencia vive en Ajustes (viaja en el backup) y se copia a `localStorage` para
aplicarla antes del primer render.

**D-41. Notificaciones.** Se piden solo desde Ajustes, con un botón. Sin permiso: vibración y beep.

**D-42. E2E.** `e2e/offline.spec.ts` corre contra el build de producción servido en `/gym/`: instala el
SW, corta la red, importa el fixture, registra series, cambia de variante, recarga y verifica sesión,
resumen e historial, y que no hubo requests externas. Corre en CI (job `e2e`).

**Nota sobre D-02 con poleas.** Con incremento de 5 kg, el jalón prono a 45 kg (+11 %) pasa a
progresión por reps extendida (hasta 13). Si la pila tiene placas de 2,5, bajá el incremento en Ejercicios.

## Auditoría (09/11)

**D-43. Aproximaciones en vivo.** Mientras no haya series efectivas, las aproximaciones se calculan con el
peso que tengas en el stepper de la serie efectiva (no solo con el sugerido por el motor). Ese peso
tipeado se conserva al registrar aproximaciones. Con la primera efectiva registrada, las aproximaciones
dejan de mostrarse.

**D-44. Descanso real.** Se guarda en cada serie (`restSec`) al registrarla: segundos desde la serie
anterior **del mismo ejercicio** (aproximaciones incluidas), sin contar el traslado entre ejercicios.
No se registra si pasaron menos de 10 s (carga seguida o series anotadas de memoria) ni más de 30 min
(pausa larga). Editar una serie no lo recalcula. Se muestra en cada serie, como promedio de las
efectivas en el resumen de texto y en el historial por ejercicio, y se exporta en el CSV (`descanso_s`).
Las series importadas del seed no tienen descanso.

**D-45. Seguridad.** Ver `docs/SEGURIDAD.md`. CI con permisos mínimos (`contents: read`).

## Versión visible

**D-46. Versión.** Ajustes → Acerca de muestra el commit corto (en CI, `GITHUB_SHA`; local, `git rev-parse`) y la
hora de compilación (hora local del dispositivo). El botón "Buscar actualización" pide al service worker que
revise el servidor y avisa si hay una versión nueva; la instalación sigue siendo con el aviso "Actualizar".
Cada build cambia la hora, así que cada deploy genera una versión nueva aunque el código no haya cambiado.

## Ícono

**D-47. Ícono.** Pesa negra sobre fondo amarillo (`public/icons/icon.svg`), inclinada y con sombra suave. Las
versiones maskable y apple-touch son a sangre y la pesa queda dentro de la zona segura central, para que la máscara
circular de Android no corte nada; las de uso normal (192/512) tienen esquinas redondeadas transparentes. Los PNG
se regeneran con `node scripts/gen-icons.mjs`. El fondo de la pantalla de arranque (manifest) sigue siendo el oscuro
de la app.

**D-48. Actualizar no toca los datos.** Los datos viven en IndexedDB del origen; el service worker solo reemplaza
archivos de la app (caché). Verificado en Chromium: con datos cargados y una sesión a medias, se publicó un build con
otro ícono, se actualizó desde el aviso y quedaron idénticas las 10 sesiones y los 22 ejercicios. No cambiar `start_url`
ni el origen: cambiarlos sí crearía otra instalación sin los datos. El ícono de la pantalla de inicio lo gestiona
Android/Chrome (WebAPK) y puede tardar en refrescarse.

## Autorregulación (PR 1)

**D-49. Sueño y energía del día.** Día "bajo" = promedio de sueño y energía ≤ 2 (por ejemplo 2 y 2, o 1 y 3). Solo
afecta a esa sesión y siempre como sugerencia: (a) no se sube carga ni se suma una rep, se mantiene el peso de trabajo y
se repite lo de la última vez; (b) se sugiere una serie menos por ejercicio, mínimo 2. No se impone nada: podés subir igual.
No aplica en semana de deload (ya baja la carga) ni si no respondiste las preguntas. Sin historial suficiente tampoco cambia
nada. Es independiente de la sugerencia de deload (promedio de las últimas 3 sesiones ≤ 2,5, D-32).

**D-50. El mesociclo se pausa.** Una semana (lunes a domingo) del mesociclo ya cerrada y sin ninguna sesión terminada no
cuenta: el número de semana y el deload se corren una semana por cada una. Marcar un día como salteado no cuenta como
sesión. La semana en curso nunca se considera pausada y se deja de contar cuando el mesociclo ya habría terminado. Con
deload adelantado (`deloadFrom`) la fecha del deload queda fija. Es un cálculo derivado de las sesiones, no se guarda: si
después cargás una sesión de esa semana, la pausa desaparece. No hay botón de pausa manual; para cambiar el calendario se
edita el inicio del mesociclo.

**D-51. RIR en la progresión.** Solo se pregunta en la última serie efectiva de cada ejercicio (en las demás hay un
"+ RIR" opcional). El motor usa el RIR de la última serie efectiva al peso de trabajo de la última vez; sin dato, nada
cambia. Reglas: (a) todas las series al tope de reps y la última con RIR 0 **la primera vez** → mismo peso, repetí para
llegar con 1 en reserva; si ya lo repetiste al tope, se sube (nunca bloquea más de una vez); (b) RIR 3+ sin llegar al tope →
hasta +2 reps en vez de +1, sin pasar el tope; (c) con día bajo (D-49) manda el día bajo. Las series excluidas no cuentan.
Además, las sesiones del mismo día se ordenan por hora de inicio y no por id.

**D-52. Molestia o dolor.** Se marca por ejercicio durante la sesión (`pain`: molestia o dolor). Efecto en la próxima
vez que hagas ese ejercicio, por encima del día bajo y del RIR: molestia → mismo peso y repetir lo de la última vez
(sin sumar rep); dolor → −10 % de la carga, mismas reps. Es una sugerencia editable. La sugerencia nombra la causa y
recuerda que podés cambiar de variante (o consultar a un profesional si es dolor). En la revisión del mesociclo, si hubo
molestia o dolor en 2 de las últimas 3 veces y hay una alternativa de la misma familia, se propone rotar la variante
(tildada por defecto). Se ve en el historial por ejercicio y en el resumen de texto (`[molestia]`) y se exporta en el CSV.
La marca no excluye las series de la progresión ni del volumen.

**D-53. Poco tiempo hoy.** Opción al empezar la sesión: no se agregan los ejercicios opcionales (el escalador) y se
sugiere una serie menos por ejercicio ("podés dejarlo en N"), igual que un día bajo pero sin mantener los pesos. Es solo
una sugerencia: el plan no cambia y no afecta la progresión (no se marca "sin datos suficientes" por hacer menos series).

**D-54. Identidad visual "deportiva oscura".** Fondo casi negro, un solo acento lima (`--color-accent-solid` para fondos
de botones con `--color-on-accent` encima; `--color-accent` para texto y bordes, más oscuro en el tema claro para que
tenga contraste). Tipografía: Archivo variable (ejes peso y ancho), un único archivo `woff2` de 90 KB empaquetado en
`src/assets/fonts/` con su licencia OFL, sin requests externos y precacheado por el service worker (`font-src 'self'`).
Títulos y números grandes en Archivo condensada y mayúsculas (utilidades `title` y `digits`). Sin dependencias nuevas. El
color de los gráficos no cambió. Cambian `theme_color` y `background_color` del manifest (no `start_url` ni `scope`).

**D-55. Modo foco en la sesión.** En la lista de la sesión y en cada ejercicio se ocultan las pestañas y las acciones
van fijas abajo (`BottomBar`, sobre la barra de descanso, que sigue visible). El resumen sí muestra las pestañas. Desde la
lista se sale con "← Salir" (la sesión queda a medias y Hoy ofrece "Continuar"). El botón principal es "Seguir: <primer
ejercicio sin completar>" y, cuando no queda ninguno, "Terminar". Cada ejercicio es una pantalla nueva (se reinician el
menú, las aproximaciones y la edición al cambiar).

**D-56. Pantalla de ejercicio.** La recomendación de hoy va en grande (`25 por mano × 8·8·7`) junto con la última vez en
una sola tarjeta; las aproximaciones sugeridas se pliegan en una línea con su avance; peso y reps son números grandes con
−/+ debajo y "Guardar serie" dentro de la tarjeta. Pie fijo: ← / Repetir la anterior / →. El menú ⋯ reúne "Ocupado →
alternativa", molestia/dolor, saltear y la nota del ejercicio; un punto en el ⋯ avisa si hay molestia/dolor o nota. La
nota de seguridad sigue visible. Los textos de la recomendación no cambian de lógica: el cálculo vive en
`features/session/recommendation.ts` y lo comparten la pantalla del ejercicio y la lista de la sesión.

**D-57. Sin duración estimada.** El motor no calcula cuánto dura una sesión y no se inventa: Hoy no muestra tiempo
estimado. La lista de la sesión muestra solo el tiempo transcurrido desde que empezó (dato real, `startedAt`) y las series
hechas sobre las planificadas (con el recorte del deload aplicado).

**D-58. Pantallas secundarias con el mismo sistema.** Historial (fecha en bloque, insignias bajo el nombre), Volumen
(resumen "N de 13 músculos en rango", barras más gruesas, la explicación plegada), Resumen de sesión (cifras grandes,
récords destacados, el texto copiable plegado), Plan, Ajustes ("Calidad de datos" plegada con su conteo) y el historial
por ejercicio ("Próxima vez" destacada). El `Stepper` tiene dos versiones: la grande, para registrar series, y
`compact` (una fila), para listas y formularios. No cambia ninguna regla ni dato.

**D-59. Sensación al usar.** Al guardar una serie: vibración corta (`navigator.vibrate`, no hace nada donde no hay soporte)
y la fila nueva entra con una animación breve. Si la serie es récord según el motor (`findPRs`, calculado antes de guardar
solo para el aviso), la vibración es distinta, la fila brilla y aparece "¡Récord!" unos 3 segundos; el registro no cambia.
Después de guardar, la tarjeta de la serie siguiente se desplaza hasta quedar a la vista sobre las barras fijas (se mide
su altura real con `--bar-h`). Las pantallas entran con un fundido corto y el fin del descanso resalta la barra del
temporizador. Con "reducir movimiento" del sistema se anulan todas las animaciones (regla global ya existente). Un día
sin entrenamiento muestra el próximo del plan.

**D-60. Velocidad en el gimnasio.** (a) Mantener apretado − o + repite el paso (a los 450 ms, cada 110 ms); un toque suma
uno y el teclado sigue funcionando. (b) Al completar las series del plan, el editor se reemplaza por "Ejercicio completo"
con un botón "Siguiente: <ejercicio>" y "+ Serie extra" (Repetir la anterior sigue agregando series). (c) Las rayitas de
arriba en la pantalla del ejercicio son botones: saltan a cualquier ejercicio sin volver a la lista. (d) Hoy muestra la
sesión en curso con sus series y el ejercicio que sigue, y "Continuar" abre ese ejercicio. El avance de la sesión (series
hechas contra planificadas por ejercicio, deload incluido, y cuál sigue) es `sessionProgress` en `engine/session.ts`, con
tests; lo usan Hoy y la lista de la sesión.

**D-61. Accesibilidad y pantallas chicas.** Contraste medido (WCAG): el texto secundario (`slate-500`) y el apagado
(`slate-600`) se redefinieron en los dos temas para llegar a 4,5:1 y 3:1 sobre fondo, tarjeta y fichas; el acento lima
y el texto sobre el botón de acento superan 4,5:1. `src/ui/contrast.test.ts` lee los colores de `src/index.css` y falla
si un par baja del mínimo. Objetivos táctiles de 44 px de alto como mínimo (fichas, enlaces de volver, resúmenes
desplegables, rangos de volumen); la flecha de volver en el ejercicio es un botón de 44×44 con el nombre "← Sesión", y
las rayitas de salto se angostan (hasta 24 px) si hay muchos ejercicios en vez de desbordar. `e2e/layout.spec.ts` recorre
las pantallas a 375 y 320 px y verifica que no haya desborde horizontal, que todo control tenga nombre accesible y que
ningún objetivo sea menor a 24 px de ancho o 44 de alto.

**D-62. Almacenamiento protegido, visible.** La app ya pedía almacenamiento persistente al abrir (`usePwa`), pero no se
veía el resultado. Ajustes → Backup muestra si el navegador lo concedió: protegido (✓), sin proteger (con aviso, "Pedir
protección" y, si no está instalada, la sugerencia de instalarla) o sin información. Es una señal de cuánto importa el
backup: el navegador decide solo y puede decir que no. Además, "Compartir backup" usa el menú del sistema (Drive, correo,
WhatsApp) cuando el navegador lo permite: manda el JSON como `application/json` y, si no lo acepta, como texto plano con la
misma extensión. Compartir con éxito cuenta como backup hecho (reinicia el recordatorio de 7 días); cancelar no. Sin
probar en un celular real.

**D-63. Pantalla de rescate.** Un `ErrorBoundary` rodea cada pantalla (se reinicia al navegar, así las pestañas y el
descanso siguen funcionando) y otro toda la app. Si algo falla al dibujar, se muestra "Algo falló. Tus datos están a
salvo" con Exportar backup (lee la base directamente, sin pasar por la pantalla rota), Volver a Hoy, Recargar y el detalle
del error. No cubre errores dentro de las consultas a la base: ahí la sección puede quedar vacía en vez de mostrar el
rescate. "No encontrado" es una pantalla real (con enlace a Hoy) y desaparece el `Placeholder` de los hitos.

**D-64. Sesión que quedó abierta.** Si la sesión en curso es de un día anterior, la tarjeta de Hoy dice "Quedó sin
terminar" y ofrece, además de Continuar, Terminar así (solo si tiene series) y Descartar (con confirmación). Terminar así
cierra en la hora de la última serie registrada y no "ahora", para que la duración del resumen no se infle con los días
que pasaron (`finishStaleSession`).

**D-65. Lógica del registro en el motor y más pruebas.** Tres decisiones que estaban enterradas en `ExercisePage` pasan a
`engine/entry.ts` (funciones puras, con tests): con qué se prellena la próxima serie (`nextSetDefaults`), qué
aproximaciones faltan (`pendingWarmups`) y si una serie sería récord (`wouldBeRecord`). Sin cambio de comportamiento. Un
cambio de UX: tras guardar una serie extra vuelve la tarjeta "Ejercicio completo" (antes quedaba el editor abierto).
`e2e/flows.spec.ts` cubre saltear y deshacer, editar y borrar una serie, ejercicio completo con serie extra y saltar
entre ejercicios, y el ciclo de backup: exportar el JSON y restaurarlo en un navegador vacío (otro contexto) con las mismas
sesiones y el plan. Al escribirlos aparecieron dos trampas de las pruebas, no de la app: la barra de pestañas también es
una lista (contar `listitem` sin acotar a `main` suma 5) y el título de la lista de la sesión repite el del Resumen
(esperarlo por texto deja pasar antes de que la app termine de navegar). Se acotan a `main` y se espera el botón del Resumen.

**D-66. Superseries.** Se arman al momento, desde la lista de la sesión ("Hacer superserie"): 2 o 3 ejercicios que no estén
salteados, completos, ya agrupados ni sean cardio. El plan no cambia. Los del grupo quedan contiguos en la lista, en el lugar
del primero (`SessionItem.group`, opcional: backups anteriores se leen igual, el formato no cambia). Una sola pantalla: cada
ejercicio con su objetivo de hoy y su peso y reps (prellenados como en el registro normal, editables); "Guardar ronda" guarda
una serie de cada uno que todavía tenga series por hacer, en una sola escritura y con la misma hora. El descanso arranca al
cerrar la ronda, no entre ejercicios, y es el más largo de los descansos del grupo. Con distinta cantidad de series (lateral
4, posterior 3, curl 3), cada uno completa las suyas: la última ronda solo muestra los que faltan. La ronda en curso es la
menor cantidad de series hechas entre los pendientes más uno (`groupView`). El `restSec` de cada serie es lo que tardó la
ronda. Las series se editan y se borran en la misma pantalla. Para el motor son series efectivas comunes: no se ajusta
nada por hacerlas en superserie. Límites de esta versión: en la pantalla del grupo no hay aproximaciones, marcas (rest-pause,
drop), RIR, alternativa, molestia/dolor, nota ni saltear; para eso se usa "Deshacer superserie" (los ejercicios quedan sueltos
y con sus series). Sin probar con el celular en el gimnasio.

**D-67. Variantes que se alternan.** Una variante es un ejercicio de la misma familia, con su propio historial y su propia
progresión (no se mezclan mancuernas con máquina). Las opciones de cada ejercicio del plan (`PlanItem.alt`, ya existente) se
arman en Plan → "Variantes": agregar una que ya existe de la familia, o crear una nueva ahí mismo con su unidad (mancuerna
por mano, barra por lado, polea en kg o máquina en ladrillos). Crear copia la configuración (rango, descanso, músculos,
aproximaciones); con otra unidad el paso de carga pasa a uno razonable (ladrillos 1, resto 2,5; se cambia en Ejercicios) y se
descarta el peso de la barra o del carro. Las opciones valen en todos los días donde aparece el ejercicio (es el mismo
ejercicio). En la sesión, cuando el plan tiene opciones, la pantalla del ejercicio muestra un selector con el nombre corto
(lo que va entre paréntesis: "Mancuernas", "Máquina") y se cambia con un toque. Cambiar sin series hechas reemplaza el
ejercicio; con series hechas, la otra variante se agrega como un ejercicio nuevo a continuación (el avisa un texto). La
variante sin historial no recibe un peso inventado: el motor muestra la de la familia solo como referencia. El menú ⋯ conserva
"Ocupado → alternativa" con toda la familia. Sin selector dentro de una superserie.

**D-68. Aproximaciones editables, a la vista.** Antes de la primera serie efectiva, la entrada en calor está abierta (ya no
plegada): las aproximaciones que sugiere el motor, cada una con su peso y reps (−/+ y tocar el valor para escribir) para
ajustarlas antes de anotarlas con el ✓, y "+ Aproximación" para sumar otra, que copia la última fila a la vista (o la última
anotada; sin nada, peso vacío y 8 reps). Una fila anotada sale del panel aunque se haya anotado con otro peso. El motor sigue
sin sugerir un peso ya anotado como aproximación (no repite). Al guardar la primera serie de trabajo el panel desaparece y las
aproximaciones anotadas quedan en la lista, donde se modifican o borran tocándolas. Una aproximación no dispara el descanso.
Cuando ya no quedan sugeridas, queda solo el botón "+ Aproximación". El esquema por ejercicio (Pesadas 4, Liviana 1,
Ninguna) no cambia. En la superserie no hay aproximaciones.

**D-69. Fase del mesociclo (bulk, cut, mantenimiento).** Se declara por mesociclo (`Mesocycle.phase`, opcional: sin el campo, el motor
se comporta como siempre; compatible con backups anteriores). La app no conoce el peso corporal ni las calorías: la fase es una decisión
tuya, y solo cambia cómo se **interpreta** el progreso y qué se sugiere; no toca cargas ni series. Bulk y mantenimiento: sin cambios en el
motor. **Cut:** (a) un ejercicio que no mejora no es "estancado" sino "manteniendo" (insignia neutra), porque mantener el rendimiento en
déficit ya es un buen resultado; (b) una baja de e1RM en las últimas tres exposiciones cuenta como regresión solo si supera el 5 %
(`CUT_REGRESSION_TOLERANCE`); lo menor es ruido normal del déficit; (c) por eso el deload sugerido por estancamiento (D-32) y la
rotación propuesta por estancamiento (D-33) no se disparan por "manteniendo" (sí por sueño y energía bajos, "me siento quemado" y
molestias o dolor); (d) el volumen objetivo semanal por músculo pasa al 80 % de los rangos de Ajustes, redondeado a medias series
(`CUT_VOLUME_FACTOR`), en Volumen y en la revisión, según la fase del mesociclo de esa semana (`phaseAt`). **Largo de bloque:** al elegir
la fase se sugiere un bloque (cut 4+1; bulk y mantenimiento 5+1) y se aplica solo si lo aceptás ("Aplicar"); es una pauta general, no una
regla. El 5 %, el 80 % y el 4+1 son heurísticas mías, no una prescripción: están en `engine/phase.ts` para cambiarlas. El siguiente
mesociclo hereda la fase, y en la revisión de fin de bloque se puede elegir otra. Se ve en Hoy, en el Plan, en Volumen y en el Historial
("manteniendo").

**D-70. Peso corporal opcional.** Una medición por día (`bodyweights`: `{ id: 'bw-AAAA-MM-DD', date, kg }`, 20 a 400 kg; guardar de nuevo el mismo día
la reemplaza). Se anota en Plan → "Peso →" (pantalla `/peso`, con el día editable para cargar uno olvidado) y se ve la tendencia: último peso, cambio por
semana y un gráfico semanal. Es **solo descriptivo**: no entra en ningún cálculo de carga, progresión ni sugerencia, y no se compara con ninguna meta.
La semana se promedia (lunes a domingo); el cambio por semana es la pendiente por mínimos cuadrados de las últimas 4 semanas con datos (cuenta las
semanas reales, no inventa las que faltan) y exige al menos 3. Hoy muestra una fila discreta ("Anotar el peso de esta semana") solo si ya
anotaste alguno o el mesociclo está en Cut o Bulk. **Base de datos:** primera migración, `db.version(2)` agrega la tabla `bodyweights` y no toca
la v1 (un test abre una base creada con el esquema anterior, con datos, y verifica que se conserva todo y que la tabla nueva anda). **Backup:** campo
`bodyweights` opcional (el formato no cambia de versión). Un backup anterior se lee igual; "Mezclar" no toca los pesos existentes y "Reemplazar todo"
con un archivo sin pesos los borra, y la vista previa lo muestra en "Pesos corporales".

**D-71. Descansos: aproximaciones y descanso real corregible.** (a) **Aproximaciones:** al anotar una serie A arranca un temporizador corto (45 s por defecto,
`DEFAULT_WARMUP_REST_SEC`), rotulado "(aprox.)"; se cambia en Ajustes → "Descanso entre aproximaciones (s)" (`settings.warmupRestSec`, entero 0 a 600; 0 = sin
temporizador). Las aproximaciones siguen sin entrar en el descanso medido ni en el promedio (D-19, D-44). (b) **"Saltar"/"Cerrar" marca el inicio de la serie
siguiente:** el temporizador sigue contando mientras ya estás entrenando, y el descanso real es hasta que empezaste, no hasta que guardás. Al tocar "Saltar" se
guarda la hora en `localStorage` (`gym.restSkip`, con la clave del ejercicio o de la superserie) y la próxima serie guardada de ese ejercicio la consume una sola vez:
`restSec` = marca − fin de la serie previa (`restFromSkip`). La marca solo vale si es posterior a la serie previa, no es del futuro y tiene menos de 15 min
(`MAX_SKIP_AGE_SEC`); si no, se usa el descanso entre guardados de D-44. No es un dato de la base: si se pierde, el descanso queda como antes. (c) **Corregir a mano:**
al editar una serie, "Descanso (s)" (pasos de 15 s) y "Sin dato". Sin cambios de esquema de Dexie; `warmupRestSec` es opcional en el backup.

**D-72. Revisión de fin de bloque: variantes hechas y "rotar todas".** (a) **Qué variante se hizo:** la revisión suma "Variantes que hiciste": para cada ejercicio del plan con
alternativas, cuántas sesiones del bloque (en ese día del plan, sin contar el deload anterior al cierre ni las sesiones en curso) tuvieron cada variante, la más usada primero y,
a igual cantidad, en el orden del plan (`variantsUsedIn`). Cuenta una variante solo si tuvo series cargadas y no se salteó; si no hubo ninguna, no hay fila (no se inventa nada).
(b) **Rotar todas con un toque:** si hay más de una rotación propuesta, un botón las tilda todas ("Rotar todas las variantes (N)") y vuelve a lo sugerido ("Dejar solo lo sugerido");
no toca las propuestas de series (`withAllRotations`). Cada rotación sigue pudiéndose destildar a mano. Rotar es lo de siempre (D-33): la variante nueva pasa a ser la titular y la vieja queda
como alternativa. Sin cambios de datos ni de backup.

**D-73. Plantilla del bloque siguiente, preparada de antemano.** En Plan → "Preparar el bloque siguiente" (pantalla `/plan/siguiente`) se arma una **copia editable del plan de hoy**
para el bloque que viene: series, qué variante es la titular (la anterior pasa a alternativa, igual que al rotar en la revisión) y ejercicios que se sacan. Agregar ejercicios nuevos
no está, ni acá ni en el Plan: **hoy la app no permite agregar, sacar ni reordenar los ejercicios de un día, ni crear ejercicios nuevos** (solo series y variantes); eso exige re-importar
un archivo. (Una versión anterior de esta nota decía que se hacía en el Plan: era un error.) **Dónde se guarda:** campo opcional `nextPlan` del mesociclo activo (no hay tabla ni migración de Dexie; viaja en el backup).
**Cómo se aplica:** al "Empezar el siguiente" desde la Revisión, el plan del bloque nuevo es la plantilla ya resuelta (`resolveNextPlan`) más lo que se acepte en la revisión; la plantilla
no queda ni en el bloque cerrado ni en el nuevo. **Qué prevalece:** la plantilla es tuya y no se pisa sin que lo aceptes: la revisión propone encima de ella (series por volumen
sobre las series de la plantilla; no vuelve a proponer rotar lo que ya rotaste), pero lo que muestra del bloque que termina (PRs, volumen, estancados, variantes que hiciste) sigue saliendo
del plan de hoy. **Casos borde:** los días de la plantilla se emparejan por id con los del plan de hoy (un día que la plantilla no trae queda como está; uno que ya no existe se ignora);
se descartan los ejercicios que ya no existen o están archivados y, de las alternativas, las inutilizables. Si cambiás el plan de hoy después de preparar la plantilla, al aplicarla
gana la plantilla (es lo que planificaste). Las notas del bloque nuevo dicen cuántos cambios traía la plantilla.

**D-74. Volver tras una pausa.** Al empezar una sesión, si pasaron **10 días o más** desde la última sesión terminada (`COMEBACK_MIN_DAYS`; con tres sesiones por semana es haber faltado a una semana), el chequeo previo
suma el chip "Vuelta tras N días", **activado por defecto y desactivable** (entonces se entrena como siempre). Según los días: **10-20** carga ×0,95 y una serie menos; **21-41** ×0,9 y dos tercios de las series;
**42 o más** ×0,8 y la mitad; nunca menos de 2 series ni más de las planificadas (`comebackFor`, `comebackSets`). Con 2 o 3 repeticiones en reserva según el tramo. Los umbrales y factores son pautas generales mías, no una
prescripción: con pausas cortas se pierde poco y lo que más pesa es volver de golpe con todo el volumen. **Cómo se calcula:** parte del **último peso de trabajo**, sin la subida que habría tocado (no se progresa al volver; si no, ×0,9 sobre
un peso ya subido sería el 100 % de la última vez), con las **mismas reps** de la última vez; sin una última vez válida no se inventa un peso (queda para elegir a mano). **No se suma, gana la más fuerte:** con deload en la
misma semana se usa la reducción más fuerte de las dos (carga y series); si la última vez hubo dolor (D-52, −10 %), también; en una sesión de vuelta no se aplica el "día bajo" ni la serie menos de D-49 (ya se redujo). **Guardado:**
`Session.comebackDays` (los días al empezar), opcional en el backup. **No es base de progresión**, PR ni tendencia (igual que el deload, D-29); sí cuenta para el volumen semanal. **Límites a propósito:** solo la primera sesión de vuelta:
la segunda parte de la última sesión normal antes de la pausa (con pausas de 42 días o más conviene bajar a mano); y la app solo ve fechas, no sabe si la pausa fue por lesión o por vacaciones (para una lesión sigue
estando la marca de molestia o dolor por ejercicio, D-52).

**D-75. Avisos de patrón durante la sesión.** Tres avisos cortos, neutros y descartables ("Entendido", se guarda en `meta` con la clave `risk:<aviso>`), solo mientras se entrena. **Son reglas simples sobre lo que
ya registrás, no un diagnóstico ni una predicción de lesiones**: la evidencia para predecir lesiones a partir de un registro de entrenamiento es floja, y los umbrales son pautas mías (están en `engine/risk.ts`).
(1) **Compuestos al fallo en la misma sesión:** con 2 o más ejercicios compuestos con alguna serie de trabajo a RIR 0 (`FAILURE_SESSION_MIN`), la lista de la sesión lo dice, y en cada compuesto que todavía no empezaste
recuerda que podés dejar 1 o 2 en reserva. "Compuesto" = tiene músculos secundarios (`isCompound`); es una aproximación a "pesado", no hay un dato mejor en el catálogo. (2) **Racha en el mismo ejercicio:** 3 o más
veces seguidas terminado al fallo (`FAILURE_STREAK_MIN`), mirando las sesiones anteriores de esa misma variante sin deload ni vuelta; una vez sin dato de RIR corta la racha (no se presume fallo); se muestra antes de la
primera serie de trabajo. (3) **Salto de volumen:** esta semana (con lo que va de la sesión en curso) supera en 50 % o más y en 4 o más series el promedio semanal de las últimas 4 semanas, por músculo (mismo cálculo de la
pantalla Volumen: primarios 1, secundarios 0,5); el promedio usa solo semanas con sesiones, sin deload ni vuelta tras una pausa y exige al menos 2, y un promedio menor a 4 series no cuenta (un músculo que casi no se
entrena); no se avisa en una sesión de deload ni de vuelta. Se muestran los dos mayores saltos. **Depende de que cargues el RIR:** sin RIR, los avisos 1 y 2 no se disparan. **Fuera de alcance:** el resumen final, y
los avisos por zona del cuerpo (siguiente paso).

**D-76. Molestias por zona del cuerpo.** Se anotan por zona (cuello, hombro, codo, muñeca, espalda alta, lumbar, cadera, rodilla, tobillo) con intensidad (molestia o dolor) y "desde cuándo", de dos maneras: **suelta**
(Hoy → "Anotar una molestia", como una contractura fuera de la sesión) y **desde un ejercicio** (al marcar molestia o dolor, D-52, se puede elegir la zona). Se cierran con "Ya pasó" y el registro queda. **Base de datos:**
`db.version(3)` agrega la tabla `zoneIssues` y no toca lo anterior (un test abre una base v2 con datos y verifica que se conserva todo); **backup:** `zoneIssues` y `Exercise.zones` opcionales (el formato no cambia de versión).
Una zona tiene a lo sumo una molestia activa: volver a anotarla conserva la fecha más vieja y el dolor no baja solo. **Qué ejercicios cargan cada zona** (`engine/zones.ts`): se deduce por músculos: **mucho** si la zona tiene un músculo
primario suyo, **algo** si es secundario. Es una aproximación mía: el catálogo no tiene cuello, trapecio ni antebrazo, así que el cuello se asocia a espalda alta y deltoides y la muñeca no se deduce de nada. Por eso **se corrige a mano**:
en Ejercicios → editar, "Zonas que carga"; si se corrigen, manda esa lista (cuenta como mucho) y "Volver a deducirlas" la quita. **Qué hace con una zona activa:** (a) en la lista de la sesión, un aviso por zona con los
ejercicios de hoy que la cargan (mucho y algo) y "Ya pasó", y "Carga <zona>" en cada fila; (b) en cada ejercicio que la carga, antes de la primera serie de trabajo: el aviso, dejar 1 o 2 en reserva o una serie menos, y las
**variantes de la misma familia que la cargan menos** (las del plan primero) para cambiar con un toque; con dolor, recomienda consultar a un profesional. **Lo que NO hace:** no cambia las sugerencias de carga ni la progresión (para eso
sigue estando la marca por ejercicio, D-52), no diagnostica ni predice, y no propone cambios al plan (eso queda para el siguiente paso). Una variante que se sugiere solo aparece si sus zonas difieren de las del ejercicio actual,
es decir, casi siempre después de corregirlas a mano.

**D-77. Propuestas al plan por una molestia, y volver atrás.** Con una zona activa, Plan → "Molestias" propone cambios al plan que se aplican con un toque (uno por uno o "Aplicar todas"); también se llega desde el enlace "Propuestas para el plan"
de Hoy. Por cada ejercicio del plan que carga la zona (D-76) y por día del plan (`zoneProposals`): (a) si hay una **variante de su familia que la carga menos**, pasar a esa (cualquiera de la familia, las opciones del plan primero; la anterior queda como
alternativa, igual que al rotar en la revisión, D-33); (b) si no hay y la carga **mucho**, **una serie menos** (nunca menos de 2, y no se repite donde ya se aplicó); (c) si la carga solo algo y no hay variante, no se propone nada (alcanza con el aviso).
Un ejercicio tiene a lo sumo una propuesta por día: la de la zona más urgente (dolor primero). **Una molestia es temporal, así que los cambios se anotan en ella** (`ZoneIssue.planChanges`): cuando pasa ("Ya pasó"), el Plan ofrece **"Volver el plan a como estaba"** o
**"Dejar así"** (se conserva el plan y se olvida el registro). Deshacer respeta lo que se cambió después: unas series que editaste a mano o una variante que ya no es la titular **no se tocan**, y los cambios encadenados se deshacen del último al primero.
Solo se aplican y se anotan los cambios que todavía modifican el plan (una propuesta desactualizada no hace nada). **Limitaciones a propósito:** no cambia la sesión en curso ni las sugerencias de carga, no toca el plan del bloque siguiente (D-73) y la elección de
qué proponer es una regla simple mía (variante o una serie menos), no un programa de rehabilitación. Con muchos ejercicios que cargan la zona salen varias propuestas; "Aplicar todas" las aplica juntas.

**D-78. Reglas ajustables y deload con opciones.** Los umbrales que puse yo (no son prescripciones) se ven y se cambian en **Ajustes → "Reglas del motor"**, cada uno con su valor por defecto: **vuelta tras una pausa** (días mínimos, 7 a 21; carga de vuelta por tramo,
corta, media y larga, 50 a 100 %), **avisos** (compuestos al fallo por sesión, 2 a 5; veces seguidas al fallo, 2 a 6; salto de volumen, 20 a 200 % sobre el promedio y 1 a 10 series de más) y **deload** (tipo). Se guardan **solo los que cambiás**
(`Settings.rules`, opcional, sin migración de la base); un valor inválido o fuera de rango vuelve a su valor por defecto sin tirar el resto (`resolveRules`), y "Restablecer las reglas" borra el campo. El motor recibe las reglas por parámetro
(con los valores de siempre por defecto) y las pantallas las leen con `useRules()`. **Deload con tipo:** "Como ahora" (la mitad de las series y −10 % de carga), "Más liviano" (la mitad de las series y −20 %) y **"Semana sin pesas"**: es el descanso
planificado, así que la semana de deload sin sesiones **no cuenta como pausa ni corre el mesociclo** (`pausedWeeks`); Hoy lo dice ("Semana sin pesas: descansá") y, si entrenás igual, la sesión sale liviana (−20 %). Con la vuelta tras una pausa o un dolor
marcado (D-74, D-52) sigue ganando la reducción más fuerte. **No se pueden cambiar** (a propósito, para no llenar la pantalla): los límites de los tramos de pausa (21 y 42 días), las series de la vuelta por tramo, ni qué cuenta como "compuesto".

**D-79. RIR a la vista.** Dos de los tres avisos de patrón (D-75) y parte de la progresión (D-51) dependen del RIR, y antes estaba escondido detrás de "+ RIR" (salvo en la última serie efectiva, que lo pregunta). Ahora, **en toda serie efectiva el
RIR está siempre a la vista** (0, 1, 2 y 3+, opcional, tocar de nuevo lo quita), tanto al anotar como al editar una serie ya guardada; las aproximaciones y el cardio no lo tienen. No se rellena solo ni se hereda de la serie anterior (no se inventan datos).
En el **resumen de la sesión**, si quedaron ejercicios trabajados sin RIR en ninguna serie efectiva, una línea lo dice ("RIR cargado en 1 de 2 ejercicios", `rirCoverage`); con todos cargados o sin ejercicios trabajados, no dice nada. El RIR ya se
veía en el historial por ejercicio y en las series de la sesión (`@2`). **Sin cambios de datos.**

**D-80. Resumen por semana o por bloque.** Pantalla `/resumen` (desde Historial → "Resumen →" y Plan → "Resumen →") que junta lo que ya se calcula en otras pantallas, con las mismas reglas: **sesiones** (hechas, y de cuántas del plan en la semana; cada una lleva a su resumen),
**series por músculo contra tu rango** de Ajustes (con el 80 % en cut, D-69), **PRs** (contra todo lo anterior, como en la revisión del mesociclo), **RIR cargado** y **avisos** (sesiones con compuestos al fallo y, solo en la semana, saltos de volumen, con las reglas de D-78),
**molestias** que se superponen con el período (D-76) y **peso** (el de la semana y el cambio contra la anterior; en el bloque, el último y el cambio desde el primero, D-70). **Semana:** de lunes a domingo, con "←" y "→" hasta la primera semana con sesiones; las series son las de esa semana.
**Bloque:** del lunes en que empezó hasta su final (corrido por las semanas pausadas, D-50, y por el modo de deload, D-78) o hasta hoy si no terminó; si hay más de uno se elige; las series por músculo son **el promedio semanal de las semanas con sesiones sin contar el deload**
(el deload sí suma en el total de series hechas y se marca en la lista). "Copiar resumen como texto" (`summaryText`) trae lo mismo que la pantalla. Es **descriptivo**: no propone nada ni compara con metas más allá de los rangos de series; una semana de deload lo aclara. Solo cuenta sesiones terminadas.
**Sin cambios de datos.**

**D-81. Calibración con tus datos.** Pantalla `/calibracion` (desde Resumen). Por ejercicio, la app **recalcula qué te habría sugerido antes de cada sesión** (`recommend` con el historial de ese momento, sin deload ni vuelta, y con "mantené el peso" en los
días de sueño y energía bajos) y lo compara con el **peso de trabajo** que usaste: seguiste la sugerencia, usaste menos o usaste más (`evaluateSuggestions`, `calibrate`, últimas 6 comparaciones; hacen falta 4 o más para mostrar un ejercicio). De las veces que sugirió **subir**, cuenta
en cuántas no subiste. **Es una aproximación, no un veredicto:** usa las series planificadas de hoy y el rango base del ejercicio (no el del plan, para que aplicar un cambio no mueva lo medido), y no sabe por qué elegiste otro peso (técnica, cansancio,
discos disponibles); la primera sesión de un ejercicio no se compara y las que no tenían datos suficientes tampoco. **Propuesta (`rangeProposal`), con la única palanca que ya existe, el tope de reps del plan:** si en 3 o más sugerencias de subir no subiste en el 60 % o más,
**amplía el tope en 1** (hasta 2 sobre el del ejercicio): sumás reps antes de que te pida subir de peso; si en 4 o más comparaciones trabajaste con más peso del sugerido en el 60 % o más, **acorta el tope en 1** (nunca más de 1 por debajo del del ejercicio ni a un rango
de menos de 3 reps): te pide subir antes; si coinciden, gana ampliar. Se aplica con un toque en todos los días del plan donde está el ejercicio (`rangeOverride`, el mismo campo de siempre, sin cambios de datos) y **"Restablecer rango" lo quita**; no se propone para ejercicios
que no están en el plan. Los umbrales (4, 6, 60 %, 3, 2) son pautas mías y están como constantes en `engine/calibration.ts`; no se ajustan en Reglas. No cambia nada solo.


**D-82. Copia automática antes de migrar la base.** Al abrir la app, **antes** de que Dexie migre la base `gym` a una versión nueva del esquema, se guarda una copia de lo que hay (`data/safety.ts`, `snapshotBeforeMigration`). Se lee con IndexedDB crudo, sin migrar, así que no depende de que el esquema nuevo funcione; se compara la versión guardada (Dexie guarda la versión × 10) contra `SCHEMA_VERSION` (`db.ts`, **hay que subirla al agregar un `db.version(n)`**; un test comprueba que coincide con `createDB`). La copia queda en **otra base de IndexedDB, `gym-safety`** (la base `gym`, su clave y el origen no cambian), en el mismo formato que "Exportar JSON" (se importa tal cual), y se conservan las **últimas 2**. Instalación nueva o base ya al día: no copia nada ni crea bases. En **Ajustes → Backup → "Copias automáticas"** se ven (fecha, de qué versión a cuál, sesiones) y se pueden descargar o borrar; sin copias, no aparece.
`bootDatabase` (`data/boot.ts`) corre antes de dibujar la app y abre la base para saber si migró: si **la base no abre**, o **no se pudo guardar la copia**, aparece una pantalla propia (`BootGate`) con "Descargar copia", "Reintentar" y, si la base abrió, "Seguir igual". Si falla una migración, IndexedDB la deshace y la base queda como estaba.
**Límites:** la copia vive en el mismo navegador que los datos, así que **no protege contra que el navegador borre todo** (para eso, el backup afuera del celu, D-62); solo cubre un error de migración o un esquema mal migrado. **Solo se dispara cuando hay una migración pendiente**: tu base real ya está en la v3, así que esto protege las migraciones que vengan (la v2 y la v3 ya pasaron y no se pudieron copiar). Antes de "Importar → Reemplazar" no se hace copia automática (el flujo ya pide confirmar). No hay dependencias nuevas.

**D-83. Armar el plan desde la app.** En **Plan → "Editar ejercicios"** (un interruptor; "Listo" lo cierra) cada ejercicio de cada día suma **↑ Subir, ↓ Bajar y Sacar**, y cada día un **"+ Agregar ejercicio"** (`engine/planEdit.ts`, `planRepo`). Decisiones mías, que acordamos seguir: (a) **solo el plan activo**: la plantilla del bloque siguiente (D-73) no se edita acá; (b) el orden se cambia con botones (nada de arrastrar: una mano, en el gimnasio); (c) **un ejercicio nuevo** se crea con lo mínimo y se afina después en Ejercicios.
**Sumar:** un ejercicio que ya existe (buscador, sin archivados y sin los que ya están en el día **ni como opción de otro ejercicio del día**: dos veces lo mismo en una sesión no tiene sentido) o uno nuevo. Entra al final con **3 series**; si ya está en otro día del plan trae sus **opciones y su rango del plan**, porque es el mismo ejercicio en todos los días (D-67, D-81). **Sacar:** pide confirmación, **no borra el ejercicio ni su historial**, y un día se queda **al menos con un ejercicio**. **Ejercicio nuevo** (`/ejercicio-nuevo`, también desde Ejercicios → "+ Ejercicio nuevo"): nombre, unidad (**las cinco**), reps, incremento, descanso, **al menos un músculo primario** (salvo minutos, que es cardio: sin músculos ni aproximaciones) y familia opcional (vacía = familia propia; con una existente se comporta como variante). Rango, incremento y descanso arrancan con **valores por unidad que puse yo** (`UNIT_DEFAULTS`, no validados). Empieza sin historial ni sugerencia de peso; secundarios, zonas de molestia, barra y notas se completan en Ejercicios. El id sale del nombre y nunca pisa uno existente.
**Plantilla del bloque siguiente:** si ya hay una preparada, lo que agregues o saques hoy **no la toca** (al empezar el bloque rige la plantilla, D-73). Para que no sea una sorpresa, la lista de cambios de la plantilla ahora marca también **"se agrega"** (`planChanges` con `kind: 'added'`): lo que la plantilla trae y el plan de hoy ya no tiene. **Limitaciones a propósito:** los días y su día de la semana no se tocan (siguen siendo los tres); no se edita el plan en medio de una sesión (las series planificadas de la sesión en curso salen del plan de hoy, igual que al cambiar las series); los cambios de molestias (D-77) ya tolerados: si un ejercicio que tenía un cambio anotado se saca, "Volver el plan a como estaba" simplemente no encuentra nada que deshacer. **Sin cambios de datos:** es el mismo `PlanDay.items`, sin migración ni campos nuevos en el backup.

**D-84. Diagnóstico y chequeo de integridad.** Pantalla `/diagnostico` (Ajustes → "Diagnóstico"). **Solo mira: no cambia ni arregla nada** (arreglar solo puede borrar algo que sí importaba; si aparece un problema, lo ves y decidís). Muestra el estado (versión de esquema de la base contra la que espera esta app, almacenamiento protegido o no, último backup, cantidad de copias automáticas de D-82, registros por tabla) y el chequeo, que se corre al abrir y con "Revisar de nuevo".
**Problemas** (`engine/integrity.ts`, puro): fecha que no existe; sesión con un ejercicio (o una variante de la que se cambió) que no existe; **lista de ejercicios de la sesión (`exerciseIds`, el índice del historial) que no coincide con lo anotado**; series con valores imposibles (negativos, sin número, reps con decimales); más de un mesociclo activo; el plan con ejercicios que no existen o **repetidos dentro de un día** (como titular o como opción, lo que D-83 evita); y, en `data/diagnostic.ts`, que **lo que se exporta cumpla el esquema del backup** (`backupSchema`): si no, el backup de hoy no se podría importar mañana. **Avisos** (menos graves): más de una sesión sin terminar, sesiones de un día del plan o un mesociclo que ya no existe, ejercicio archivado en el plan y problemas en la plantilla del bloque siguiente (que se descartan solos al empezar el bloque, D-73). Cada hallazgo trae hasta 8 casos concretos y el total.
"**Copiar para avisar**" arma un texto con versión de la app, esquema, cantidades, almacenamiento y hallazgos (códigos e ids de ejercicios o sesiones), **sin pesos, reps ni notas**. **Límites:** los chequeos son los que se me ocurrieron, no una auditoría completa; no compara contra una versión "correcta" (no hay) ni mide rendimiento; un dato que pasa todo esto puede igual ser un error de carga tuyo (eso no lo ve). **Sin cambios de datos.**

**D-85. Semana normal: el deload sin sesiones es el deload, y un botón para elegir.** Problema real (de uso): con el deload "como siempre", **una semana de deload en la que no entrenabas contaba como una falta** (D-50): el mesociclo se corría y **el deload volvía a tocar la semana siguiente**, con sus series reducidas y **sin rest-pause ni drops**, aunque ya hubieras descansado. D-78 lo había resuelto solo para "Semana sin pesas", y ese era justo el modo menos obvio de encontrar. **Ahora, en cualquier modo, una semana de deload sin ninguna sesión terminada cuenta como el descanso (el deload hecho) y no como una pausa** (`pausedWeeks`, ya no recibe las reglas): el mesociclo pasa a "terminó" y la semana siguiente es normal. El modo de deload queda para lo que cambia al entrenar (−10 % o −20 %) y para el mensaje de Hoy. Una semana de **acumulación** sin sesiones sigue siendo pausa; con un deload de 2 semanas, descansar solo la primera no cierra el deload. **Cambia el comportamiento de D-78** (los tests de ese caso cambiaron a propósito).
**Elegir una semana normal.** (a) **"Esta semana es normal"** en la tarjeta de deload de Hoy y en la del mesociclo en Plan: **el deload pasa al lunes siguiente** (`postponeDeload`: pone `deloadFrom` al lunes que viene; sirve para el deload adelantado y para el que tocaba por calendario; el mesociclo se alarga una semana, y se puede volver a pedir con "Hacer deload esta semana"). (b) **"Entrenar normal"** en una sesión en curso que nació de deload (`trainNormal`): le saca la marca de deload (vuelven las series, la carga y rest-pause y drops, que se recalculan en el momento) y, si la semana figuraba como deload, también pasa el deload a la semana siguiente para que las próximas sesiones sean normales. **Límites:** no corrige las sesiones ya **terminadas** que quedaron marcadas como deload (siguen contando como deload en el historial y fuera de la progresión); "Entrenar normal" no cambia las series ya anotadas. **Sin cambios de datos:** usa `Mesocycle.deloadFrom` y `Session.deload`, que ya existían.

**D-86. Cargar de otra forma, desde la sesión.** Problema real: el sillón extensor está en ladrillos y a veces la máquina libre es otra, con discos. La unidad es una propiedad del ejercicio (cambiarla no convierte el historial), así que alternar entre máquinas no se podía hacer en el momento. **En "Más opciones" de un ejercicio sin series hechas aparece "Cargar de otra forma"**: eliges la unidad (discos / kg totales, ladrillos, barra por lado, mancuernas por mano), se crea una **variante** con nombre sugerido ("Sillón extensor (discos)", editable), se suma como opción del plan y se cambia a ella (`OtherLoadPanel`, usa `createVariant`, `setPlanAlt` y `swapExercise`). La próxima vez se elige con un toque en el selector de variantes. **Límites:** cada variante tiene su **historial propio** (no se mezclan unidades ni se infiere equivalencia entre máquinas; la de familia solo se muestra como referencia, §6.5), así que la progresión de la variante nueva arranca de cero; solo aparece antes de la primera serie del ejercicio; no hay conversión ladrillos ↔ kg. **Sin cambios de datos.**

**D-87. Elegir qué entrenar sin depender del día de la semana.** Problema real: entrenás un día que no es el del plan (p. ej. un viernes). En **Hoy**, los días del plan se nombran **"Entrenamiento 1 (Torso)", "Entrenamiento 2 (Pierna A)", "Entrenamiento 3 (Full body)"** (`engine/dayLabel.ts`): el número sale del orden del plan por día de la semana y lo de paréntesis, del nombre guardado sin su "Lunes: ". **No se renombra nada en los datos** (el Plan, el Historial y las sesiones siguen con el nombre guardado; el plan sigue atado al día de la semana para la sugerencia de hoy). Cuando hoy no toca nada, la lista **viene abierta** ("Elegí qué entrenar") en vez de escondida en "Hacer otro día". El título de Hoy, el "Próximo" y la lista usan el nombre nuevo. **Límites:** la pantalla de la sesión y el resumen siguen mostrando el nombre guardado ("Jueves: Full body"), así que un mismo día se ve con dos nombres según la pantalla; "Pierna A" no se llama "Piernas" porque no hay forma de renombrar días desde la app. **Sin cambios de datos.**

**D-88. Progresión y series de la revisión, con más criterio.** Problemas reales de uso: (a) al empezar el bloque la app sugería **+5 kg (un disco) y más reps** en el remo; (b) proponía **una serie más en casi todos los ejercicios**.
**(a) Peso de trabajo para progresar** (`validity.progressionWeight`, usado por `recommend`, el día bajo, el dolor y la vuelta tras una pausa): ahora es **el mayor peso al que se completaron las series planificadas**, no el mayor a secas. Antes, **una sola serie más pesada al final** (probar un disco más, una serie "a ver si sale") se volvía la base de la sugerencia: la app pedía ese peso para todas las series, con una rep más. Si ningún peso completa las series, sigue el mayor (D-01 se mantiene para eso: "sin datos suficientes"). **No pude confirmar que fuera la causa exacta del caso del remo con los datos que tengo**; es un error real de todos modos. **Pendiente de confirmar con tus números de esa sesión.**
**(b) Sumar series** (`reviewMesocycle`): cada músculo por debajo del objetivo era candidato y la app sumaba una serie en todos (con el objetivo por defecto de 10 a 20, los 13 músculos salían "por debajo" en el fixture: 11 propuestas, todas tildadas). Ahora solo se propone sumar a un ejercicio si: **(1)** las dos últimas veces **completó las series que tenía el plan en el bloque** (no las de la plantilla); **(2)** **no está estancado ni en baja** (si está estancado, la respuesta es rotar variante, no más volumen); **(3)** no es opcional ni cardio y tiene **menos de 6** series; y **(4)** el bloque no terminó con **sueño y energía bajos** (promedio ≤ 2,5). Se ordenan por cuánto les falta y se suman **a lo sumo 2 series por bloque** (`MAX_ADDED_SETS`), una por músculo. Sacar series queda como estaba. **Siguen tildadas**: ahora son pocas y justificadas, y se destildan de a una.
**Límites:** el tope de 2, el de 6 series y el umbral de sueño/energía son criterio mío, no validados; el objetivo de volumen por defecto (10 a 20) sigue siendo alto para un plan de 3 días y se edita en Ajustes; "completó las series" mira series a un mismo peso, no la calidad (reps ni cercanía al fallo). **Sin cambios de datos.**

**D-89. Volumen realista para 3 días pesados.** Problema real: "son 3 días, entrenando muy pesado es ridículo 4 series". El objetivo por defecto de **10 a 20 series por músculo y semana** (D-35) es de un plan de 5-6 días, y con un plan de 3 sesiones la revisión se pasaba el bloque pidiendo más series. Cambios: **(a)** el objetivo por defecto baja a **6-12** (`defaultSettings`), un criterio mío, no validado, que se edita en Ajustes → Volumen; **(b)** **migración única al arrancar** (`data/volumeDefaults.ts`, llamada desde `bootDatabase`): si **todos los músculos siguen en 10-20** (nunca los tocaste) pasan a 6-12; si cambiaste aunque sea uno, no se mueve nada. Deja una marca en `meta` para no repetirse (si después lo volvés a poner en 10-20 a propósito, se respeta); **(c)** la revisión **nunca propone pasar de 3 series** en un ejercicio (`MAX_PROPOSED_SETS`, reemplaza el tope de 6 de D-88). Lo que ya tenés con 4 o más series en el plan no se toca: solo deja de proponerse sumar. **Límites:** el 3 vale para todos los ejercicios por igual (un aislado liviano podría tolerar más, pero no lo distingo); el 6-12 es el mismo para todos los músculos. **Cambia datos guardados** (los ajustes de volumen, una sola vez y solo si estaban intactos); sin migración de esquema.

**D-90. Agujetas y llegar cansado, antes de entrenar.** Pedido: "¿cómo estás de agujetas?" para acomodar la próxima sesión (si el lunes hice pecho y el jueves sigue doliendo, bajar peso o reps), y que si vengo "de pedo" no suba peso. **"De pedo" es "a duras penas": llegar con lo justo, sin recuperar. Se trata como un solo botón de "no subas peso hoy".**
**Pantalla previa a la sesión (la de sueño y energía):** (a) un botón **"Vengo a duras penas"** (`Session.offDay`); (b) **"¿Cómo estás de agujetas?"**, solo por los músculos **primarios de los ejercicios de hoy que se entrenaron en los últimos 5 días** (`musclesToAsk`), con Poco / Bastante / Mucho por músculo; sin marcar es "nada". Si no se entrenó nada de eso, no se pregunta.
**Qué cambia (criterio mío, no validado):** *cansado*: **mismo peso que la última vez, mismas reps y una serie menos sugerida** (la misma mecánica del día de sueño o energía bajos, D-49: se mantiene, no se baja). *Agujetas poco*: no se sube carga. *Bastante*: **−5 % de carga** con las reps de la última vez. *Mucho*: **−10 % y una serie menos sugerida**. El nivel de un ejercicio es el mayor de sus músculos primarios. En deload o vuelta tras una pausa mandan esos, no las agujetas.
**La sesión siguiente:** un ejercicio hecho con agujetas de **2 o más no es base de progresión** (`SessionItem.sore`; `exposuresOf` lo omite, igual que el deload): si no, la próxima vez se partiría de la carga reducida y se perdería lo ganado. Con agujetas de 1 y con "cansado" **sí cuenta** (se entrenó al peso de siempre). Al cambiar de variante, la nueva toma las agujetas de su propio músculo.
**Límites:** el criterio de −5 % y −10 %, la ventana de 5 días y la serie menos son heurísticas mías. Con discos de 2,5 por lado, −5 % y −10 % pueden caer en el mismo escalón. Las agujetas no se preguntan por músculos que hoy no entrenás. **Cambia datos** (campos opcionales nuevos en sesiones y ejercicios, un backup anterior se lee igual); sin migración de esquema.

**D-91. Meta de esfuerzo por semana (RIR) y progresión contra ella.** Auditoría pedida con una app de periodización para hipertrofia como **referencia, no copia**: no pude leer sus materiales oficiales (el sitio no está accesible desde acá y la app es de pago), así que esto es **mi diseño**, tomando solo la idea general de bajar las reservas a lo largo del bloque. **La auditoría completa** (qué hace la app y qué brechas hay) está en la conversación; este es el primer punto acordado de cuatro (siguen: feedback después de la sesión, rampa de series dentro del bloque, progresión con las dos últimas sesiones).
**La meta** (`engine/effort.ts`): las semanas de acumulación van de **RIR 3 a RIR 1**, repartido parejo (bloque de 5 semanas: 3, 3, 2, 2, 1; de 4: 3, 2, 2, 1; de 3: 3, 2, 1). **Nunca se programa el fallo (RIR 0)**: con 3 días pesados, lo que lastima es la carga al límite, y los avisos de fallo (D-75) siguen. El deload y la vuelta tras una pausa no tienen meta (ya tienen la suya). Se fija **al empezar la sesión** (`Session.targetRir`), como el deload: si después se mueve el bloque, las sesiones ya hechas conservan la meta con la que se hicieron. Hoy muestra "Esta semana: dejá N en reserva en cada serie" y el ejercicio lo recuerda en la tarjeta de hoy.
**En la progresión** (`progression.recommend`, usa el RIR de la última serie efectiva de la última vez contra **la meta que tenía esa sesión**): *sobrar 2 o más* reservas por encima de la meta → hasta 2 reps más (antes, con 3 o más de reserva, sin importar la semana: en la semana 1, con meta 3, 3 de reserva ya no cuenta como que sobró); *pasarte 2 o más* (menos reserva que la meta) → **mismo peso y mismas reps**, sin sumar una rep; y si fue al llegar al tope por primera vez, repetir antes de subir (como con RIR 0). **Sin RIR cargado, o sin meta (sin bloque), no cambia nada** o rige el criterio de antes. Ese RIR hay que cargarlo: la app no lo supone.
**Límites:** la forma de la rampa (3 a 1), el umbral de 2 reservas de diferencia y que el deload no tenga meta son criterio mío, sin validar. El RIR cargado a mano es una estimación tuya: con poca práctica suele sobrestimarse. No ajusta cuántas series hacer (eso es el punto 3). **Cambia datos** (campo opcional nuevo `Session.targetRir`; un backup anterior se lee igual); sin migración de esquema.

**D-92. Feedback después de la sesión: pump y carga por músculo.** Segundo punto de la auditoría (referencia: periodización para hipertrofia; diseño propio). En el **Resumen de una sesión terminada** aparece "¿Cómo te fue en cada músculo?" por cada músculo con **2 o más series** en la sesión (`engine/feedback.ts`): **Pump** (poco / bien / mucho) y **Carga** (fácil / justa / pesada), un toque cada uno, **opcional**; tocar de nuevo la misma respuesta la saca (`Session.feedback`, `setFeedback`). Las agujetas no se preguntan acá: ya se preguntan **antes de la sesión siguiente** (D-90), que es cuando se sienten.
**Qué hace con eso:** (a) la **sugerencia de deload** suma el motivo **"carga pesada"** cuando, en las **últimas 3 sesiones con feedback**, **la mitad o más** de las respuestas de carga es "pesada" y hay **al menos 4 respuestas**; no cambia cargas ni series por sí sola; (b) el siguiente punto (rampa de series) lo usa para decidir si conviene sumar. **Límites:** lo que respondés es subjetivo y el umbral (la mitad, 4 respuestas, 3 sesiones) es criterio mío, sin validar; sin respuestas no pasa nada. **Cambia datos** (campo opcional `Session.feedback`; un backup anterior se lee igual); sin migración de esquema.

**D-93. Series de hoy según cómo viene el músculo.** Tercer punto de la auditoría (referencia: periodización para hipertrofia; diseño propio, sin validar). **No se acumula de una semana a la otra:** cada sesión parte de las series del plan y puede sumar una o sacar una (`engine/ramp.ts`), entre **2 y 3 series** (con 3 días pesados, más de 3 por ejercicio es ruido). Se decide **al empezar la sesión** y queda fija (`Session.setsDelta`, por ejercicio, solo si no es 0), como el deload.
**Suma una** si se cumple todo: es de la **semana 2 en adelante** del bloque (la primera es el punto de partida); el plan tiene menos de 3; lo último que respondiste del músculo (hasta 10 días atrás, D-92) tiene **pump bien o mucho** y la carga **no fue pesada**; hoy **no hay agujetas marcadas ni "a duras penas"**; y las **dos últimas veces** completaste todas las series con un solo peso. **Saca una** si la carga fue **pesada** y hoy tenés agujetas de 2 o más o venís a duras penas (nunca bajo 2). Sin respuestas, no cambia nada. En deload o vuelta tras una pausa no se aplica; el ajuste va antes de esas reducciones (`sessionSets`). La progresión de carga se decide con las series del plan y después se adapta a las de hoy (`fitTargets`), para que una serie de más no arrastre el peso. El ejercicio avisa "Hoy una serie más/menos que el plan".
**Límites:** los umbrales (3 máx, 2 mín, 10 días, semana 2, dos exposiciones) son criterio mío. El pump y la carga son subjetivos. **Cambia datos** (campo opcional `Session.setsDelta`; un backup anterior se lee igual); sin migración de esquema.

**D-94. Progresión con las dos últimas sesiones y reparto del plan.** Cuarto punto de la auditoría (diseño propio, criterios sin validar).
**Pico de reps** (`progression.isSpike`): hasta ahora la sugerencia miraba solo la última sesión, y un día excepcional se tomaba como el nuevo piso. Ahora, con **el mismo peso** que la sesión anterior, si **todas** las series comparables (mínimo 2) subieron **3 reps o más**, es un pico: **no se suma rep ni se sube de peso**, se repite para confirmarlo (`note: 'spike'`). Si el pico llegó al tope, la sugerencia es repetir en el tope y recién la vez siguiente sube. Gana sobre "sumá hasta 2 reps" por RIR, pero no sobre el aviso de fatiga. Con otro peso la sesión anterior no es comparable y no cambia nada (el caso normal después de subir carga). Una sola serie que salta no cuenta.
**Reparto del plan** (`engine/distribution.ts`, aviso "Reparto de la semana" en Plan, solo si hay algo que decir): (a) **frecuencia**: un músculo con **6 series directas (primarias) por semana o más** y entrenado **en un solo día** (días con 2 o más series directas) pide repartirse en 2; los secundarios no cuentan, para no avisar de, por ejemplo, el hombro frontal que ya trabaja con los press; (b) **por sesión**: **más de 10 series** de un músculo en un día (primarias, y secundarios al 0,5) → rinde cada vez menos y cansa más. No cambia el plan ni las sesiones: es un aviso. Sin cardio ni ejercicios opcionales.
**Límites:** 3 reps, 6 series, 10 series y 2 series por día son criterio mío. No hay forma de silenciar un aviso (si lo ves y estás de acuerdo con tu plan, se ignora). **No cambia datos** (sin campos nuevos).

**D-95. Factores del día: dormí mal, calor, estrés, comí poco, enfermo, alcohol.** Pedido: sumar factores como "dormí mal" o "hace mucho calor" y que influyan en el entrenamiento, **cada uno con su efecto**. En la pantalla previa (la de sueño, energía y agujetas) hay un grupo **"¿Algo más que influya hoy?"** con 6 chips (`engine/factors.ts`, `Session.factors`), y al marcar uno se explica qué cambia. Los efectos son **criterio mío, sin validar**:
- **Dormí mal, estrés o mal día, comí poco, tomé alcohol anoche:** hoy **no se suben cargas** (mismo peso y mismas reps que la última vez, como el día bajo de D-49). No baja la carga ni cambia las series: solo frena la subida.
- **Enfermo:** lo mismo, **más una serie menos** sugerida por ejercicio (como "a duras penas", D-90). Se avisa que con fiebre o malestar fuerte conviene descansar.
- **Mucho calor:** **las cargas no cambian**; se avisa de descansar unos 30 s más entre series y tomar agua. Es solo un aviso: no hay temporizador que se ajuste.
**Cómo se combinan:** con el deload o la vuelta tras una pausa mandan esos (no se suma nada). Con agujetas manda la regla de agujetas (D-90), que además baja carga. Los factores que frenan la subida también impiden que la rampa de series (D-93) sume una serie hoy, y pueden dejar que saque una si la carga venía pesada. Un día con factores **sí cuenta como base de progresión** (se entrenó al peso de siempre).
**Límites:** "Dormí mal" se solapa con la escala de sueño 1-5: si ya marcaste sueño bajo, el efecto es el mismo y no se suma. No se ajusta la carga a la baja por ningún factor: eso queda para agujetas, deload y vuelta. **Cambia datos** (campo opcional `Session.factors`; un backup anterior se lee igual); sin migración de esquema.

**D-96. Autorregulación en vivo: bajar el peso si una serie sale floja.** Hasta ahora la app solo aprendía de una serie floja para la sesión siguiente. Ahora, **durante** el ejercicio, si una serie de trabajo sale **por debajo del mínimo del rango** (7 en un 7-10), aparece "¿Bajás a X para las que quedan?" con un botón (`engine/autoreg.ts`). **Es una oferta: no se aplica sola**, y solo baja, nunca sube. El peso ofrecido es **un escalón del ejercicio** menos que la serie floja, y **no baja más de 2 escalones** del peso con el que empezó el ejercicio. No se ofrece sin series que faltar, en cardio, en deload, con series con marca (rest-pause, drop, rebote, asistida) ni sin peso o reps cargados. Al aceptar, ese peso queda como el de las series que siguen (porque la progresión toma el de la última serie hecha).
**Efecto en la progresión:** las series al peso más bajo no completan por sí solas las del plan, así que esa sesión normalmente queda como "sin datos suficientes" (D-88): no sube y se repite. Es lo buscado. **Límites:** que "floja" sea estar por debajo del mínimo, el escalón y los 2 escalones son criterio mío, sin validar; no se mira el RIR (una serie con pocas reps y mucha reserva es rara y no se trata). **No cambia datos** (sin campos nuevos).

**D-97. El resumen suma "Cómo te sentiste".** Idea inicial: un resumen semanal. Ya existía (D-80); lo que le faltaba era lo que se marca desde D-90: se agrega **una tarjeta "Cómo te sentiste"** al resumen de la semana y del bloque, y un bloque igual en el texto copiable. Cuenta, solo de sesiones terminadas del período: **sesiones por factor del día** (D-95), **sesiones "a duras penas"**, **sesiones con agujetas de bastante o más** (2 o más, en algún músculo) y **cuántas respuestas de pump y de carga** (D-92) hubo de cada tipo. Es **descriptivo**: no propone nada ni compara. Sin respuestas no aparece. **Límites:** cuenta lo que respondiste; lo que no marcaste es "sin dato", no "bien". **No cambia datos** (se calcula al abrir).

**D-98. Copia de seguridad al terminar la sesión.** Los datos viven solo en el celu, y el aviso de backup pasaba recién a los 7 días. Dos cambios: (a) el **resumen de una sesión terminada** muestra una tarjeta "Copia de seguridad" con **"Descargar copia"** (y "Compartir…" si el navegador lo permite) cuando hay algo sin respaldar, y la marca como hecha al guardarla; (b) el aviso (esa tarjeta y el de Hoy) se dispara también con **3 o más sesiones sin respaldar**, aunque no haya pasado una semana (`BACKUP_EVERY_SESSIONS`). Sigue valiendo el criterio de antes: nunca hiciste backup y hay sesiones, o más de 7 días con sesiones nuevas.
**Por qué no es automático:** la app no tiene backend y el navegador solo guarda un archivo con un toque tuyo; no hay forma de respaldar sola. **Límites:** descargar una copia en el mismo celu no te protege si lo perdés: hay que mandarla afuera (Drive, correo), y por eso el mensaje lo dice. El 3 es criterio mío. **No cambia datos.**

**D-99. Reiniciar el bloque tras una pausa larga.** Primer punto de la revisión de la lógica de mesociclos (bloques de 5 + 1 semanas, confirmados). Hasta ahora las semanas sin entrenar corrían el bloque (D-50) pero seguía "donde iba": tras 3 semanas de pausa podías volver en la semana 4, con meta de 1 en reserva y el deload encima, cuando ya perdiste adaptación. Ahora, con **21 días o más sin entrenar** (`RESTART_MIN_DAYS`, igual que el segundo escalón de la vuelta, D-74), a mitad de la acumulación y con la última sesión dentro del bloque, **Hoy ofrece "Bloque nuevo"** (`engine/restart.ts`). **Es una oferta, no pasa sola.**
**Al aceptar:** el bloque se cierra y se abre uno nuevo desde el lunes de esta semana, con el **mismo largo y fase** y la nota "Reinicio tras N días sin entrenar"; la plantilla del bloque siguiente, si había una preparada, **pasa al bloque nuevo**. El plan de ejercicios y el historial no cambian. **"Seguir donde estaba"** guarda la semana y no vuelve a preguntar hasta la semana siguiente (o hasta que entrenes, que borra los días sin entrenar). No se ofrece en el deload, con el bloque terminado, con una sesión en curso, ni si la última sesión es anterior al bloque.
**Qué pasa con la vuelta (D-74):** sigue valiendo en la primera sesión (carga y series reducidas); el bloque nuevo se suma con la meta de reserva de la semana 1. **Límites:** los 21 días son criterio mío, sin validar; una pausa más corta no reinicia. **No cambia datos** (sin campos nuevos; la clave `restartDismissedWeek` se guarda en `meta`).

**D-100. Deload por ejercicio: completo o liviano.** Segundo punto de la revisión de mesociclos. El deload bajaba series y carga en todos los ejercicios por igual, aunque la fatiga no esté repartida igual. Ahora, al empezar una sesión de deload, cada ejercicio del plan es **completo** (la mitad de las series y −10 % de carga, como siempre) o **liviano** (**la mitad de las series y el mismo peso** de la última vez, sin la subida pendiente), según `engine/deloadMix.ts`:
- **liviano:** respondiste carga **"fácil" o "justa"** para sus músculos primarios en los últimos 10 días (D-92) **y** el ejercicio no está estancado ni en baja (D-05);
- **completo:** carga **"pesada"**, estancado o en baja, **sin respuestas** (no hay cómo saberlo: se hace lo seguro y de siempre) o cardio.
Se decide **al empezar la sesión** y queda fija (`Session.lightDeload`, solo los ejercicios livianos). **Mandan antes:** la vuelta tras una pausa (D-74) y los modos de deload que elegís en Ajustes (más liviano, semana sin pesas, D-78): con cualquiera de esos, todo es deload completo. El dolor la última vez (D-52) baja igual. El ejercicio muestra "Deload liviano" y por qué.
**Por qué:** bajar el volumen mantiene casi toda la recuperación y mantener el peso conserva la fuerza y el hábito del movimiento; quien viene fácil no necesita más. **Límites:** el criterio (carga fácil o justa + sin estancamiento + 10 días) y la idea de que mantener el peso no cansa de más son míos, sin validar; es lo que más conviene mirar tras un bloque real. **Cambia datos** (campo opcional `Session.lightDeload`; un backup anterior se lee igual); sin migración de esquema.

**D-101. Temas para elegir.** Pedido: mejorar la estética y poder elegir entre temas. En Ajustes → Preferencias → **Tema** hay ahora **9 temas** con una vista previa de cada uno (fondo, tarjeta y acento): los de siempre (**Oscuro** con acento lima y **Claro**) y siete nuevos: **Medianoche** (azul, acento celeste), **Ámbar** (negro cálido, acento ámbar), **Bosque** (verde oscuro, acento menta), **Violeta**, **Rosa**, **Alto contraste** (negro puro y acento amarillo, pensado para mucha luz) y **Papel** (claro cálido, acento marrón). Cada uno cambia **solo colores**: nada de fuentes, tamaños, ni requests (sigue 100 % offline).
**Cómo está hecho:** los colores viven en `src/index.css` como variables por tema (`html[data-theme="…"]`); el modo claro u oscuro y los nombres, en `src/lib/themes.ts`; el tema elegido va en `Settings.theme` (viaja en el backup) y también se guarda en este dispositivo para aplicarse antes del primer render, sin destello. **Un test de contraste** (`src/ui/contrast.test.ts`) exige para los 9 el mismo mínimo (4,5:1 para texto y acento, 3:1 para el texto apagado, también sobre el botón de acento) y comprueba que la vista previa de Ajustes coincida con el CSS: sumar un tema con un color flojo hace fallar el test.
**Límites:** los colores son elección mía, sin validar con uso real (se miraron en capturas, no en un celular); el contraste mide números, no gusto. **Cambia datos:** el campo `theme` admite más valores (un backup anterior, con `dark` o `light`, se lee igual; uno nuevo con un tema nuevo no se lee en una versión vieja de la app). Sin migración de esquema.

**D-102. Pautas de descanso entre series.** Primero de cinco puntos de "más ciencia del entrenamiento" (los otros: RIR por tipo de ejercicio, rampa de volumen semanal, rango de reps por tipo y calibración del RIR). **Lo que ya había:** el catálogo ya trae descansos largos para compuestos (120 a 150 s) y cortos para aislados (75 a 90 s), así que la brecha era menor de lo que dije al proponerlo. Lo que se suma (`engine/restGuide.ts`): un **piso orientativo** (compuesto **120 s**, aislado **60 s**; compuesto = tiene músculos secundarios, como en D-75; el cardio no tiene) y dos avisos, nunca bloqueantes:
- **Al editar un ejercicio**, si el descanso configurado está bajo su piso, una nota explica la pauta (en compuestos, recortar el descanso tiende a bajar las reps de las series siguientes). **0 es "sin temporizador"** y no se marca: es una decisión tuya.
- **Antes de la primera serie**, si el **descanso real promedio** de la última vez (D-44, con al menos 2 series medidas) fue **menos del 80 %** del piso, un aviso lo menciona y sugiere respetar el temporizador. El 80 % evita avisar por unos segundos.
**Límites:** los pisos son pautas generales de la literatura, no una prescripción para vos; "compuesto" por tener secundarios es una aproximación (los ejercicios que creás vos arrancan sin secundarios y se tratan como aislados). Entrenar con poco tiempo también es válido: por eso solo es un aviso. **No cambia datos.**

**D-103. Meta de RIR según el tipo de ejercicio.** Segundo de los cinco puntos de "más ciencia" (D-102). La meta de reserva de la semana (D-91) se ajusta por ejercicio: **compuesto +1** (con tope en el RIR de inicio, 3) y **aislado −1** (con piso en el RIR final, 1: nunca programa el fallo). El cardio no tiene meta. Criterio: acercarse al fallo cuesta más fatiga (sistémica y de técnica) en un compuesto pesado que en un aislado.
- Se guarda en `SessionItem.targetRir` solo si difiere de la base de la sesión (`Session.targetRir`, que no cambia). Al cambiar de ejercicio, el nuevo toma la meta de su tipo. La exposición (`exposuresOf`) y la nota del ejercicio usan la del ítem, y si no hay, la de la sesión; así el cruce con el RIR cargado (D-91) compara contra la meta real de ese ejercicio.
- Hoy muestra la meta base de la semana con la aclaración de compuestos y aislados.
**Límites:** "compuesto" = tiene músculos secundarios (los ejercicios que creás vos arrancan sin secundarios, o sea, aislados). El ±1 es criterio mío, sin validar. Datos viejos sin el campo siguen igual.

**D-104. Rampa del volumen objetivo dentro del bloque.** Tercero de los cinco puntos de "más ciencia" (D-102). Antes el rango semanal por músculo (Ajustes, por defecto 6–12 series) era el mismo en todas las semanas; empezar el bloque en el techo no deja margen para subir. Ahora, en la pantalla **Volumen**, el rango se **desliza** a lo largo de las semanas de acumulación: la semana 1 es [piso, mitad] y la última [mitad, techo], interpolando lineal y redondeando a medias series (con 6–12 y 5 semanas: 6–9, 6.8–9.8 → 7–10, 7.5–10.5, …, 9–12). Se aplica sobre el rango de la fase (en cut, el 80 %, D-?? fase), y un aviso arriba dice "Semana N de M del bloque".
- No hay rampa en deload, fuera de un bloque ni con una sola semana de acumulación. Las semanas pausadas (D-50) no cuentan, igual que en el resto de la app.
- La revisión del bloque y el resumen del período siguen comparando el promedio contra el rango completo de Ajustes (no se tocó).
- Se complementa con la rampa de series de hoy (D-93), que mira cómo viene cada músculo; esta fija a qué altura del rango se espera estar.
**Límites:** es un criterio mío sin validar; no cambia las series planificadas (eso lo decidís en el plan), solo contra qué se mide.

**D-105. Rango de reps sugerido según el tipo de ejercicio.** Cuarto de los cinco puntos de "más ciencia" (D-102). Los rangos de reps de cada ejercicio los definís vos (o vienen del catálogo y de los valores de la unidad). Al **editar un ejercicio**, si su rango queda **entero fuera de lo habitual**, una nota lo explica y un botón aplica el sugerido: compuesto con mínimo > 12 → **6–10** (con tantas reps suele frenar el cansancio general o la técnica antes que el músculo); aislado con máximo < 8 → **10–20** (cargas muy altas cargan las articulaciones sin ventaja). "Podés dejarlo así si te funciona".
- Es un aviso, nunca un cambio automático ni un bloqueo; el rango entre esos extremos (por ejemplo 12–15 en un compuesto, o 6–10 en un aislado de 8 a 10) no avisa. El cardio no tiene rango de reps.
- No se avisa en "Ejercicio nuevo": los ejercicios creados a mano arrancan sin músculos secundarios (o sea, aislados) y sus rangos parten de los valores por unidad.
**Límites:** la hipertrofia se logra en un rango muy amplio de repeticiones si hay cercanía al fallo; los umbrales son criterio mío, sin validar, y "compuesto" = tiene secundarios es una aproximación.

**D-106. Cruce del RIR cargado con las repeticiones.** Quinto y último de los cinco puntos de "más ciencia" (D-102). Aclaración: la "Calibración" que ya existía (D-81) compara el peso sugerido con el que usaste; no mide qué tan bien estimás el RIR. Esto es nuevo y usa solo tus datos: para cada ejercicio se miran las últimas 6 veces seguidas al **mismo peso de trabajo** en las que cargaste un RIR "fácil" (2 o más sobre la meta de esa sesión, D-91; sin meta, 3 o más) y se cuenta en cuántas **no subieron las reps totales** en la vez siguiente. Con al menos 3 casos y 60 % o más sin subir, el RIR de ese ejercicio se considera **optimista**.
- Efecto único: el "fácil" se toma con **un punto de descuento**. La app solo te pide sumar hasta 2 reps (`rir_fast`) si seguís con 3 o más puntos sobre la meta; con justo 2, pasa a sumar 1 rep, con la nota "Cargaste mucha reserva, pero al repetir el peso las reps no subieron". No toca el lado difícil (RIR bajo, tope sin reservas), la subida de peso ni el deload.
- Subir de peso o cambiar de peso entre dos veces no cuenta como caso (no hay comparación al mismo peso). Corre dentro de `recommend`, así que la calibración (D-81) lo hereda.
**Límites:** no sumar reps también puede ser cansancio, mala noche o un mal día, no solo un RIR optimista; el descuento es de un punto y reversible (cuando las reps vuelven a subir, deja de aplicarse). Umbrales (6 veces, 3 casos, 60 %) criterio mío, sin validar.

**D-107. Largo adaptativo del próximo bloque.** En la **revisión del mesociclo** aparece "Largo del próximo bloque" con 4, 5 o 6 semanas de acumulación (más el actual si es otro). La app sugiere moverlo **una semana** según cómo salió el bloque (`blockLength.ts`):
- **Una menos** (mínimo 4) si pasa alguna de estas: se adelantó el deload (D-85); sueño y energía de las últimas 3 sesiones ≤ 2,5; ≥ 25 % de las sesiones (con al menos 6) fueron "a duras penas" o con un factor que frena (D-95); ≥ 40 % de los ejercicios evaluables del plan estancados o en baja (el mismo umbral del deload sugerido, D-05).
- **Una más** (máximo 6) solo si todo se cumple: ≥ 6 sesiones, el bloque se completó (semanas con sesión ≥ semanas de acumulación), ninguna sesión a duras penas ni con factor que frena, estancados < 20 %, readiness ≥ 3,5 (o sin dato) y ≥ 3 PRs.
- Si no hay señales, queda el mismo largo. El texto dice los motivos; el largo sugerido viene elegido y se cambia con un toque antes de empezar. Queda en las notas del bloque ("Bloque de N semanas de acumulación").
- No toca el deload ni las fases: el largo por fase de Plan → Editar (cut = 4) sigue siendo una pauta aparte y se puede cambiar ahí. Los bloques de 3 u 8 semanas solo se eligen a mano en Editar.
**Límites:** todos los umbrales son criterio mío, sin validar; el largo "ideal" de un bloque depende mucho de la persona y no hay una regla firme en la literatura. Con pocos datos (bloque corto o con pausas) no alarga.

**D-108. Techo de volumen personal.** Primero de cuatro puntos de "más lógica" (techo de volumen, fase según peso, objetivos por bloque, deload reactivo). El rango semanal de series por músculo de Ajustes (6–12) es genérico, y cuánto volumen se recupera varía mucho. Con lo que respondés al terminar cada sesión (D-92), una **semana cuenta como pasada de rosca** para un músculo si la carga fue "pesada" en 2 o más sesiones, o "pesada" con "poco" pump en una. Si pasó en **2 o más semanas, de 4 o más con respuestas** (sin deload ni vueltas tras pausa), y esas semanas tuvieron **más series en promedio** que las normales (si no, no se le echa la culpa al volumen), el techo probable es **una serie por debajo de la menor de esas semanas** (media serie de resolución, nunca por debajo del mínimo del rango).
- En **Volumen** aparece la tarjeta "Tu techo de volumen" con una línea por músculo y un botón "Usar N de máximo" que cambia el máximo en Ajustes. Nada se aplica solo; solo se propone si el techo es menor que el máximo actual.
**Límites:** criterio mío, sin validar; el cansancio también depende del sueño, la comida y el resto de la semana, y las respuestas son subjetivas. Sin e2e (hace falta historial de varias semanas con respuestas, y el reloj fijo no lo permite); cubierto con tests del motor y de datos.

**D-109. Tendencia del peso contra la fase.** Segundo de los cuatro puntos de "más lógica". La fase la declarás vos (D-69); ahora se la compara con lo que hace tu peso (cambio semanal de D-70, con 3 o más semanas de mediciones; sin eso no se dice nada). Pautas generales en **% del peso por semana**: bulk **+0,1 a +0,5** (más rápido suma sobre todo grasa; más lento o al revés, tal vez falte comida), cut **−0,25 a −1** (más rápido arriesga músculo y rendimiento; más lento o al revés, el déficit no se da), mantenimiento **±0,15**.
- **Peso corporal:** debajo del cambio por semana, una nota "Va con lo esperado para X" o el aviso que corresponda, con la aclaración de que es una pauta general.
- **Revisión del bloque:** si lo que parece indicar el peso (sube ≥ +0,15 → Bulk, baja ≤ −0,25 → Cut, si no Mantenimiento) difiere de la fase elegida para el próximo bloque, una nota lo menciona ("Tu peso viene bajando: se parece a Cut"). No cambia la fase ni nada más: la elegís vos.
**Límites:** los rangos son criterio general, no una prescripción; un peso estable puede ser recomposición, y el agua, la sal o el ciclo de comidas mueven la balanza. No toca cargas, series ni progresión.

**D-110. Metas de e1RM por bloque.** Tercero de los cuatro puntos de "más lógica". En **Plan**, bajo el mesociclo y fuera del deload, una tarjeta "Metas del bloque" para los **ejercicios clave** (los hasta 3 compuestos del plan con más exposiciones, mínimo 6). Se toma tu ritmo real: ventanas del largo del bloque (acumulación + 1 de deload) hacia atrás desde el inicio, con al menos 2 exposiciones con e1RM cada una y hasta 4 ventanas; el **cambio relativo del mejor e1RM de una ventana a la siguiente**, mediana, acotado a **0 a +5 %**. La meta del bloque es ese ritmo sobre tu mejor e1RM del bloque anterior; con ritmo nulo o negativo, o en cut, la meta es **mantener** (nunca una meta de bajar). Con menos de 2 ventanas con datos no hay meta (no se inventa).
- Seguimiento: el camino a la meta es **lineal** por semana de acumulación; tu mejor e1RM del bloque hasta hoy se compara con lo esperado: **adelantado** o **atrasado** a más de ±1 %, si no **en camino**; "sin datos este bloque" si todavía no hay.
- e1RM = Epley en kg comparables (D-07), el mismo de PRs y tendencia.
**Límites:** una referencia mía, sin validar; el e1RM por Epley es una estimación y varía con el rango de reps usado, y un solo mal día puede mover el "mejor" de una ventana. Nada cambia cargas ni sugerencias.

**D-111. Deload reactivo: fatiga que se junta dentro del bloque.** Último de los cuatro puntos de "más lógica". El deload sugerido (D-05, D-92) ya miraba estancamiento, readiness, "quemado" y carga pesada. Ahora además junta **señales sueltas** (`reactive.ts`) sobre las últimas 6 sesiones terminadas de acumulación (mínimo 4; sin deload ni vueltas tras pausa): **effort** (≥ 40 % de al menos 6 respuestas de RIR terminaron 2 o más reservas por debajo de la meta, D-91 y D-103); **off_days** (2 de las últimas 4 sesiones a duras penas o con un factor que frena, D-95); **sore** (2 de las últimas 3 con agujetas "bastante" o "mucho", D-90); **reps_drop** (en ≥ 30 % de los ejercicios con 3 exposiciones al mismo peso, las reps bajaron seguido; con al menos 3 evaluables).
- Una señal sola no hace nada. Con **2 o más a la vez** se agrega el motivo "se juntaron varias señales de fatiga" a la tarjeta de Hoy que ya existía ("Sugerencia: adelantar el deload", con los motivos listados). **Siempre con tu OK**: "Ahora no" la descarta por la semana y "Deload esta semana" lo adelanta. Nada se aplica solo.
**Límites:** criterio mío, sin validar; cada señal por sí sola tiene explicaciones inocentes (una mala noche, un día duro, bajar reps por probar otra técnica). Sin e2e (hace falta historial de varias sesiones con RIR y factores, y el reloj fijo no lo permite); cubierto con tests del motor.

**D-112. Marcar un ejercicio del plan como opcional desde la app.** El plan ya admitía ejercicios opcionales (vienen del seed: van al final de la sesión, no cuentan en lo planificado y se omiten en la sesión corta), pero no había forma de marcarlos desde la app. Ahora, en Plan → "Editar ejercicios", cada fila tiene el botón "Hacerlo opcional" (y lo desmarca). Es un cambio de un solo día y un solo ejercicio. Motivo: un día pesado con un ejercicio exigente al final (zancadas) que a veces se llega muerto.

**D-113. RIR a un toque al terminar el ejercicio.** El RIR estaba siempre a la vista en el editor de cada serie (D-79) pero en un backup real solo 20 de 341 series de trabajo (6 %) lo tenían: las series se cargan rápido, con "Repetir la anterior", y el RIR se saltea. De él dependen la meta de esfuerzo (D-91, D-103), el cruce con las reps (D-106) y las señales de fatiga (D-111). Ahora, en la tarjeta "Ejercicio completo" (cuando se hicieron las series del plan) aparece **"¿Cuántas reps te quedaron en la última serie?"** con 0, 1, 2 y 3+, la meta del día al lado, y se guarda en la última serie de trabajo con un toque (otro toque lo saca). Es opcional: nada se completa solo, porque un valor por defecto falsearía los datos. No aparece en cardio ni en deload.

**D-114. Duración real de la sesión y oferta de "sesión larga".** La duración era `terminó − empezó`. En un backup real figuraban sesiones de 4 a 23 horas: se abre la sesión horas antes de entrenar o se cierra al día siguiente. Ahora (`sessionTime.ts`) se suman los tramos entre marcas (inicio, cada serie guardada, fin o ahora) y **cada tramo cuenta como máximo 15 minutos**: una pausa más larga es tiempo fuera del gimnasio. Se usa en "En curso · N min", en el resumen de la sesión y en el resumen por período. Sin horas de series, la diferencia simple.
- **Sesión larga:** con **120 min** de entrenamiento real y ejercicios sin ninguna serie, aparece un aviso con "Saltear lo que no empecé" (marca esos ejercicios como salteados; después se cierra como siempre). No cierra nada solo.
**Límites:** 15 y 120 min son criterio mío, sin validar; una pausa real larga entre series (descanso muy largo de una serie pesada) se recorta igual. Las sesiones ya guardadas se recalculan al mostrarlas, no se reescriben. Sin e2e del aviso (el reloj fijo del e2e no llega a 120 min de actividad sin armar un historial); cubierto con tests del motor.

**D-115. "¿Por qué esta sugerencia?"** En la tarjeta de Hoy de cada ejercicio hay un botón que despliega la regla que decidió la carga, en frases cortas (`why.ts`): la **regla principal** (doble progresión con el tope de reps y el incremento, subida, salto grande a tu decisión, repetir por pico o por RIR, sin historial o sin series válidas, dolor/molestia, deload y vuelta tras pausa) con la fecha de la sesión en que se basa, y lo que se suma (hoy no se suben cargas y por qué; aviso de fatiga). No calcula nada nuevo: solo cuenta lo que `recommend` y la pantalla ya decidieron; las notas que ya estaban sueltas debajo de la carga no cambian.
**Límites:** si se agrega una regla nueva a la progresión hay que sumarle su frase (el test cubre cada nota existente); no lista los umbrales de RIR ni de calibración, solo la causa.

**D-116. Presupuesto de fatiga por sesión y ejercicios que se saltean.** El aviso de reparto (D-94) miraba series por músculo, no cuánto desgasta el día entero. Caso real: un jueves con peso muerto rumano, press inclinado y jalón (todos cerca del fallo) deja molido para lo que viene después. En Plan, junto al reparto, hay dos avisos nuevos (`fatigue.ts`):
- **Día muy cargado:** cada serie planificada cuesta 1 (aislado), 2 (compuesto) o 3 (compuesto que carga la zona lumbar); sin cardio ni opcionales. Más de **40 puntos** en un día con 2 o más ejercicios avisa y propone sacar una serie del último ejercicio o pasarlo a opcional.
- **Lo salteás seguido:** un ejercicio del plan (no opcional) que en la mitad o más de las últimas 6 sesiones de ese día (mínimo 4 con ese ejercicio; sin deload ni sesiones sin terminar) quedó salteado o sin series. Una variante cambiada cuenta como el ejercicio del plan. Propone pasarlo a opcional o sacarlo.
**Límites:** los costos (1/2/3) y el tope de 40 son criterio mío, sin validar; no miran el RIR, el rest-pause ni el descanso reales, así que un día "dentro del presupuesto" puede igual cansar de más. El segundo aviso es el más confiable porque sale de lo que hacés. Nada cambia el plan solo. Sin e2e (el reloj fijo y el seed no arman un historial de 4 sesiones del mismo día); cubierto con tests del motor.

**D-117. Comida según la fase: proteína y ajuste de calorías.** La app ya conocía tu fase (D-69) y tu peso (D-70, D-109) pero no decía qué hacer con eso. En la pantalla de Peso, con una fase definida, aparece la tarjeta "Comida" (`nutrition.ts`):
- **Proteína**: 1,6 a 2,2 g por kg del último peso (bulk y mantenimiento) y 2,0 a 2,4 en cut, redondeado a 5 g.
- **Calorías**: la app **no sabe cuánto comés**. Si querés, anotás el promedio diario (campo `settings.nutrition`, opcional, con el día desde el que rige). Con 3 semanas de peso se compara tu ritmo real con el **centro del ritmo esperado** de la fase (D-109: bulk +0,3 %/sem, cut −0,625, mantenimiento 0) y, si estás fuera del rango esperado, propone sumar o restar calorías por día (1 kg ≈ 7700 kcal; pasos de 50, mínimo 100 y máximo 300 por vez). Dentro del rango: "seguí igual". Con las calorías anotadas, el peso cuenta recién **7 días después del cambio** (hay que esperar 3 semanas desde ahí); "Ya lo ajusté" guarda el valor nuevo y reinicia la espera.
**Límites:** pautas generales y criterio mío, sin validar; no es consejo médico ni dietético. La proteína no depende de tu grasa corporal ni de tus calorías; el ajuste asume que el cambio de peso viene de lo que comés (no mira agua, sal, ciclo de entrenamiento ni errores de medición, que en 3 semanas pesan mucho). No hay registro de comidas ni se calcula tu gasto. Nada se aplica solo.

**D-118. Asistente para armar el plan.** Hasta ahora el plan se armaba ejercicio por ejercicio. En Plan → "Armar un plan nuevo" (`planBuilder.ts`): elegís los días de la semana (1 a 6) y hasta 3 músculos a priorizar, y la app propone un plan completo que ves antes de usar.
- **Reparto** según la cantidad de días: 1 a 3 cuerpo completo (A/B/C), 4 torso/pierna dos veces, 5 empuje/tirón/pierna + torso/pierna, 6 empuje/tirón/pierna dos veces. Cada día son "huecos" (músculo + compuesto o aislado); no hay deltoides posterior ni cardio.
- **Ejercicios:** por hueco, el que más usaste de tu catálogo (sin archivados ni por tiempo); si el mismo hueco se repite en otro día, rota a otra variante; nunca el mismo ejercicio dos veces en un día; como alternativas, hasta 2 de la misma familia.
- **Series:** el punto medio de tu objetivo semanal del músculo (D-08) repartido entre sus huecos, el **techo** si lo priorizaste; 2 a 5 por ejercicio; después se recorta lo que haga pasar a un músculo de su techo contando secundarios al 50 % (como Volumen, D-104).
- **Orden y desgaste:** de lo que más cansa a lo que menos (D-116), con los priorizados primero a igual desgaste, y se baja de a una serie lo último hasta que el día entre en el presupuesto de fatiga.
- **Aplicar** pide confirmación y reemplaza todo el plan: cada día **conserva el id del día que ya había en ese día de la semana** (el historial sigue apuntando a un día del plan), los demás toman `plan-<día>`, y se descarta la plantilla del bloque siguiente (no cuadraría). Con una sesión en curso no se puede. El historial y el catálogo no se tocan; el mesociclo sigue igual.
**Límites:** reparto y huecos son criterio mío, sin validar, y simplificados (no hay glúteos propios, core, antebrazos ni posterior de hombro; el ejercicio que "más usaste" puede no ser el mejor). Días de entrenamiento seguidos del mismo músculo no se evitan: solo se respetan los días que elegís. Los días del plan viejo que no coinciden en día de semana quedan sin plan: sus sesiones pasadas figuran en el diagnóstico como "sin día de plan". Sin esto, el plan solo cambia con tu OK.

**D-119. Ficha de técnica por ejercicio.** En la pantalla de cada ejercicio de la sesión (debajo de la tarjeta de Hoy) y en el detalle del catálogo hay una sección plegada "Técnica" (`exerciseGuide.ts`, `TechniqueCard`): 3 puntos de cómo hacerlo, errores comunes, dónde tendrías que sentirlo y qué hacer si molesta una zona. El contenido es **por familia** (press horizontal/inclinado/vertical, remo, jalón, vuelo lateral, deltoide posterior, tríceps, bíceps, sentadilla, prensa, curl femoral, extensión de cuádriceps, gemelos, bisagra de cadera, unilateral de pierna), así que un ejercicio propio que use una de esas familias la hereda; una familia sin ficha y el cardio no muestran nada. Es contenido estático, sin red.
**Límites:** texto general de entrenamiento escrito por mí, **sin validar con un profesional** ni adaptado a tu cuerpo, movilidad o lesiones; no reemplaza a un entrenador y la ficha lo dice. Un test verifica que todas las familias de fuerza del catálogo de partida tengan ficha.

**D-120. Progreso: proyección y lectura de las últimas semanas.** Plan → "Progreso" (`progress.ts`). Los datos ya estaban (e1RM, PRs, adherencia) pero nadie los interpretaba. Dos tarjetas:
- **Últimas 4 semanas contra las 4 anteriores**: sesiones hechas contra las que pide el plan (días del plan × 4, sin deload) y, por ejercicio del plan, el mejor e1RM de cada ventana (Epley, kg comparables; mínimo 2 exposiciones en cada una): más de +1 % "mejoró", menos de −1 % "bajó", entre medio "parejo". Una línea de lectura según prioridad: menos de 70 % de las sesiones → "ganá constancia antes de sumar volumen"; 2 o más ejercicios y al menos 40 % bajaron → "revisá sueño, comida y cansancio; un deload suele recuperar"; nada bajó y algo mejoró → "seguí con el plan"; si no, "resultado mixto"; con menos de 2 ejercicios comparables, "pocos datos".
- **Hacia dónde vas**: para los compuestos clave (D-110) una recta por mínimos cuadrados sobre el mejor e1RM de cada semana (últimas 12; mínimo 4 semanas con datos que abarquen 4 o más). Con pendiente de más de ±0,25 %/sem dice "subís/bajás ~X kg por semana" y proyecta **4 semanas** (tope +6 %); si no, "parejo".
**Límites:** umbrales míos, sin validar. El e1RM por Epley varía con las reps usadas y un solo día malo o bueno mueve el mejor de la semana; el progreso real no es lineal (se frena con el tiempo y con la fase), así que la proyección es un orden de magnitud. La lectura no mira volumen, peso corporal ni RIR: solo e1RM y asistencia. No cambia ninguna carga ni sugerencia.

**D-121. Fatiga en vivo dentro de la sesión.** El presupuesto de D-116 mira el plan; esto mira lo que realmente pasa mientras entrenás (`liveFatigue.ts`), pensado para días como el jueves en que los primeros ejercicios se hacen cerca del fallo y se llega molido al resto.
- **Desgaste por serie de trabajo**: el costo del ejercicio (1/2/3, D-116) por un factor de esfuerzo según el RIR cargado (0 → 1,5; 1 → 1,25; 2 → 1; 3 o más → 0,75; sin RIR → 1) y por 1,3 si fue rest-pause o drop. Las aproximaciones no cuentan.
- **Con 4 o más series hechas** se proyecta cómo termina la sesión: lo hecho más lo que falta del plan (sin opcionales ni salteados) al ritmo de esfuerzo observado (acotado a 0,75–1,5). Se compara con **tu habitual en ese día** (mediana de tus últimas 6 sesiones terminadas, sin deload ni vueltas, con al menos 4) o, sin historial suficiente, con el presupuesto fijo de 40.
- **Aviso** en la pantalla de la sesión si la proyección pasa 10 % de la referencia ("algo más cansado") o 25 % ("bastante más"), con lo que ya hiciste, la proyección y la referencia. Muestra hasta **2 ejercicios sin empezar** (del último hacia atrás) que, salteados, la acercan a lo habitual, cada uno con su botón "Saltear X"; "Seguir igual" oculta el aviso. **Decidís vos: no se saltea nada solo.**
**Límites:** factores y umbrales son criterio mío, sin validar; sin RIR cargado todo cuenta como RIR 2, así que la señal es mejor cuanto más RIR cargues (D-113). La referencia "habitual" supone que tus sesiones anteriores fueron del mismo tipo de día; con pocos datos usa el tope fijo, que es genérico. No mide descansos, sueño ni comida.

**D-122. Revisión de la semana que ejecuta.** Los avisos de fatiga (D-116), de calorías (D-117) y de progreso (D-120) vivían cada uno en su pantalla. Plan → "Revisión de la semana" (`weeklyReview.ts`) los junta en **hasta 3 cambios concretos**, cada uno con "Aplicar" (lo hace con un toque) e "Ignorar esta semana" (vuelve a aparecer la semana que viene si el problema sigue), en este orden de confianza:
1. **Pasar a opcional** un ejercicio del plan que salteás seguido (sale de lo que hacés, D-116).
2. **Recortar una serie** del último ejercicio de un día pasado del presupuesto de fatiga (no baja de 2 series y no se propone si ya se propone pasarlo a opcional).
3. **Ajustar calorías** según tu peso contra la fase (D-117); se aplica solo si anotaste tus calorías (si no, dice dónde anotarlas).
Arriba, la cantidad de sesiones de la semana y la lectura en palabras de D-120. Sin cambios que valgan la pena, la respuesta es "esta semana no hace falta tocar nada": la mayoría de las semanas conviene no tocar el plan. "Ignorar" y "Aplicar" guardan una marca por semana y por acción (`meta`, clave `review:<lunes>:<acción>`), que no viaja en el backup.
**Límites:** criterio mío, sin validar; solo propone tres tipos de cambio, no toca volumen por músculo, variantes ni cargas. Un recorte aplicado puede dejar el día todavía por encima del presupuesto: no encadena otro hasta la semana siguiente, a propósito, para no desarmar el día de golpe.

**D-123. Copia local antes de un cambio grande.** Una app 100 % offline no puede hacer un backup "automático" a Drive u otro lado: el navegador solo escribe un archivo cuando tocás. Eso ya está cubierto (recordatorio, compartir y copia previa a una migración: D-82, D-98). Lo que faltaba era la red para errores **míos o tuyos**: desde que existe "Armar un plan" (D-118) y el modo Reemplazar del import, hay dos acciones que pisan datos. Ahora, **antes de reemplazar el plan** y **antes de importar en modo Reemplazar** (si hay sesiones que perder), la app guarda una copia completa en la base de seguridad (`gym-safety`), aparte de la principal. Se conservan las últimas 3 de estos cambios (y siguen las 2 de migración; unas no desplazan a las otras). En Ajustes → "Copias automáticas" aparecen con el motivo ("antes de reemplazar el plan"), se pueden descargar y se importan como cualquier backup. Si la copia no se puede guardar, el cambio sigue igual.
**Límites:** protege de un error en la app o de un cambio que te arrepentís, **no de perder el celu o borrar los datos del sitio**: esas copias viven en el mismo navegador. Para eso sigue valiendo el backup fuera del celu (recordatorio y "Compartir"). No hay restauración con un toque: se descarga la copia y se importa.

**D-124. Backtest con historial real y proyección ajustada por lo que completás.** Se reprodujeron por el motor las 20 sesiones de un backup real (10/12; 18 sin deload) para ver qué habría dicho la app sin esperar semanas de uso. Resultados:
- **Sugerencias de carga**: de 84 ejercicios con historial previo, la sugerencia coincidió con el peso que usaste en el 76 % (64); usaste más en 13 y menos en 7; 21 sin base. Casi todos los "más" ocurren cuando la sugerencia es "sin datos suficientes" (menos series válidas que las del plan al mismo peso) y subís igual; los "menos" son cambios grandes de peso entre sesiones (otra máquina o un dato cargado distinto), que ninguna regla anticipa. No se cambió la progresión.
- **Fatiga en vivo (D-121)**: al 40 % de las series, la proyección se pasaba para arriba cuando la sesión terminó más corta que el plan (opcionales sin hacer, ejercicios salteados). Ahora lo que falta se **escala por cuánto del plan solés completar en ese día** (mediana de series hechas sobre planificadas en tus últimas 6 sesiones del día, mínimo 4; entre 0,5 y 1). El error relativo medio de la proyección contra el desgaste real de la sesión bajó de **21,4 % a 18,0 %** (18 sesiones). Con la referencia habitual, los 4 avisos que habría dado terminaron realmente por encima de lo habitual; se le escapó una sesión que terminó 18 % por encima.
- **Presupuesto de plan (D-116)**: de los tres días solo el jueves (41 puntos) pasa el tope de 40, por poco; es justo el día que contás como pesado, pero el margen es chico: el tope no discrimina bien, solo marca.
**Límites:** una sola persona, 18 sesiones, solo 7 con algún RIR cargado (el resto cuenta como RIR 2); el 40 % es arbitrario; los resultados describen estos datos y no prueban que las reglas sean "correctas". Los datos del backup no se guardan en el repositorio.

Corrección en D-124: la consulta de sesiones por ejercicio devuelve la misma sesión una vez por cada ejercicio compartido; `usualLoad` y `completionRate` ahora cuentan una sola vez por id (antes inflaban el "habitual").

## D-125 · Modo esencial (poda de avisos en la sesión)
Ajustes → "Modo esencial" (`settings.essential`, opcional, apagado por defecto). Encendido, en la sesión se ocultan los avisos que solo informan: patrones de riesgo (`RiskNote`: fallo repetido, descanso corto, salto de volumen), sueño/energía bajos, "poco tiempo" y las aclaraciones de esfuerzo/RIR de la tarjeta de hoy. Se siguen viendo los que piden una decisión o cambian lo que hacés: deload y vuelta tras pausa, molestias activas, sesión larga, desgaste en vivo y la sugerencia de carga misma. Criterio propio, sin validar; no se borró ninguna regla, solo se oculta. Prender o apagar no pierde datos.

## D-126 · Este bloque contra el anterior
En Progreso, una tarjeta compara el bloque más reciente con el anterior (los dos últimos con al menos 3 sesiones que cuenten; sin deload ni vuelta tras pausa). Por ejercicio del plan: mejor e1RM de cada bloque (Epley, kg comparables) y mejoró/parejo/bajó con ±1 %; solo ejercicios con datos en los dos. Arriba, sesiones y series de trabajo de cada bloque, porque un bloque más largo suma más trabajo. Es descriptivo, sin consejo; criterios propios, sin validar. Un bloque se identifica por el `mesocycleId` de sus sesiones; sesiones importadas sin bloque no entran.

## D-127 · Catálogo de ejercicios listos
En Plan → Agregar ejercicio aparece "Del catálogo": ejercicios armados (rumano en Smith y con mancuernas, curl femoral acostado y sentado, hip thrust en máquina y con barra, extensión de cadera en banco 45°) que se crean y se suman al día con un toque. Se ofrecen solo los que no tenés (por id o por nombre, aunque estén archivados). Nacen sin historial; un ejercicio que ya existe con ese id no se pisa. Las familias reutilizan las fichas de técnica (se sumaron `puente_gluteo` y `extension_cadera`). Rangos, pasos y descansos son valores de arranque míos, sin validar. Smith: sin peso de barra cargado (varía por máquina); hip thrust en máquina: kg totales (si carga con ladrillos, cambiar la unidad en Ejercicios).

## D-128 · Backup con un toque
"Guardar backup ahora" en Hoy (cuando hay sesiones sin respaldar) y "Guardar copia ahora" al terminar la sesión: arman el backup y abren el menú de compartir del sistema (Drive, correo, WhatsApp); si el navegador no comparte archivos o falla, lo descargan. Cerrar el menú no cuenta como backup hecho. Sigue sin ser automático (el navegador exige un toque) y sigue dependiendo de que lo guardes fuera del celu. Los umbrales del aviso no cambian (3 sesiones sin respaldar, o más de 7 días con sesiones nuevas). En Ajustes siguen "Exportar JSON" y "Compartir backup". Nota: antes de esto ya existía compartir en Ajustes y al terminar; lo nuevo es el botón directo en Hoy y que un solo botón decida cómo.

## D-129 · Sumar un ejercicio a la sesión en curso
En la sesión, "+ Sumar un ejercicio hoy" deja elegir uno de tus ejercicios o del catálogo (D-127) y lo agrega al final con 3 series. Solo vale para hoy: el plan no cambia, salvo que marques "También dejarlo en el plan de este día". Queda registrado en `session.extras` (ejercicio → series propuestas) para que el avance y el resumen lo cuenten; la sugerencia de carga se calcula igual que para cualquier ejercicio (con su historial, o sin sugerencia si es nuevo). Si el ejercicio ya está en la sesión, no se duplica y se abre el que había. Las agujetas y la meta de RIR de hoy se aplican igual que a los del plan. Las 3 series son un valor de arranque mío, sin validar.

## D-130 · Sesión extra
Hoy → "Sesión extra: elegir qué hacer hoy" (`/extra`): armás una sesión con los ejercicios que quieras (los de un día del plan, otros tuyos o del catálogo). Si la última sesión del plan terminada en los últimos 7 días dejó algo pendiente (un ejercicio que no es opcional, salteado o con menos series que las planificadas, contando deload y variantes como el original), ya viene elegido y se avisa. Se guarda como sesión con `extra: true` y `planDayId` del día de partida (para el nombre y las variantes); los ejercicios entran con las series de ese día o 3 si no están (`extras`). La sugerencia de carga es la de siempre (historial de cada ejercicio). No cuenta como sesión del plan en la adherencia, en la tira de la semana, en "X de Y sesiones" ni en el desgaste habitual del día; sí cuenta para volumen, PRs e historial. En semana de deload arranca como deload. No aplica: agujetas del día, meta de RIR de la semana, vuelta tras pausa ni cómo llegás hoy (sueño, energía, factores): es lo que armaste vos. Con una sesión en curso no se arma otra. Criterios propios, sin validar.

## D-131 · Sacar un ejercicio de la sesión
En el menú del ejercicio (⋯), "Sacar de la sesión" (con confirmación) lo borra de la sesión en curso. Pensado para filas que se duplicaron sin querer (un toque accidental en "Ocupado → alternativa" o en "+ Sumar un ejercicio hoy"). Solo vale para ejercicios sin series cargadas: si tienen, primero se borran las series (si se quiere conservar el registro, se usa "Saltear"). No toca el plan. Si el ejercicio era parte de una superserie que queda con menos de 2, se deshace; los `extras` del ejercicio que ya no está se limpian. No se agregaron confirmaciones extra a "alternativa" ni a "Sumar un ejercicio hoy": ya piden dos toques (abrir y elegir), y ahora el error se puede deshacer.

## D-132 · Alta para quien instala sin datos
Con la app vacía, Hoy muestra un alta en vez de pedir `seed.json`: objetivo (define la fase del bloque; "no sé" la deja sin definir), experiencia, peso (opcional), equipo (gimnasio, barra en casa o solo mancuernas), días y prioridades. Con eso **propone un plan** (mismo asistente de D-118) o deja **armarlo a mano**; en los dos casos se puede cambiar, sacar y sumar ejercicios, ajustar series y renombrar días antes de guardar. Nada se guarda hasta "Usar este plan": ahí se crean ejercicios, plan, bloque de 5 + 1 semanas desde el lunes de la semana, objetivo de series y peso, todo o nada, y **solo si la app está vacía**. "Ya tengo un backup" sigue estando. Sin pestañas mientras dura.
- **Catálogo:** pasa de 7 a 42 ejercicios (incluye los de D-127) y se ofrece también a quien ya usa la app, con buscador; se suma la ficha de técnica `aperturas`. En el alta, las máquinas en ladrillos entran en kg.
- **Experiencia:** "recién empiezo" baja el objetivo a 4 a 8 series por músculo (en vez de 6 a 12), prefiere máquinas y pone un tope de 3 series por ejercicio; "ya vengo entrenando", 4.
- **iPhone:** avisa que hay que instalar antes de cargar, porque lo guardado en Safari no pasa a la app instalada.
**Límites:** valores y preferencias criterio mío, sin validar. Sin ejercicios con peso corporal ni cardio en el catálogo (se crean a mano), sin prioridad de glúteos en el reparto (límite de D-118) y sin preguntar lesiones (se anotan después en Hoy). El borrador se pierde si se cierra la app antes de terminar. No probado con usuarios reales ni en un celular real.

## D-133 · Aviso de responsabilidad
La bienvenida del alta (D-132) muestra un aviso corto: todo lo que propone la app es una sugerencia y decide quien entrena; no reemplaza a un profesional; consultar ante una lesión o condición médica; entrenar con cargas tiene riesgos. Hay que marcar "Soy mayor de 18, lo leí y entreno bajo mi responsabilidad" para seguir; sin eso no se guarda nada. Queda en Ajustes → Acerca de y se guarda la versión aceptada y la fecha (`settings.disclaimer`). A quien ya usa la app o entra con un backup no se le pide.
**Límites:** texto escrito por el asistente, sin revisión de un abogado; no garantiza que exima de responsabilidad, sobre todo si se cobra. La aceptación queda solo en el dispositivo, así que hoy no sirve como prueba para quien publica la app.

## D-134 · Cambiar de ejercicio sin duplicar y pasar series
Visto en un backup real (24/12): "Ocupado → alternativa" agregaba un ejercicio nuevo aunque ya estuviera en la sesión, así que ir y volver lo dejaba hasta 3 veces; y las series cargadas en la variante equivocada no se podían pasar, lo que terminó con un curl de polea guardado como curl con mancuernas (y una sugerencia de carga absurda para la próxima vez).
- Si la variante ya está en la sesión, se vuelve a esa; el ejercicio que se deja se saca solo si estaba vacío.
- "Estas series eran de otro ejercicio" (menú ⋯ en la sesión en curso; a la vista en una terminada) pasa todas las series a otra variante de la misma familia. Si el destino ya está, se juntan. Los números no se convierten: si la unidad es distinta, se avisa.
**Límites:** solo entre ejercicios de la misma familia y todas las series juntas. Lo ya duplicado no se toca solo.

## D-135 · Con 3 series al mismo peso alcanza para progresar
Backtest con el mismo backup (78 ejercicios en sesiones normales, con el plan actual): 45 veces la respuesta fue "sin datos suficientes" y 1 sola "subí". La causa principal es que el plan pide 4 a 6 series en varios ejercicios y se hacen 3 casi siempre. Ahora la progresión pide **el menor entre las series del plan y 3** (`PROGRESSION_SETS`); si se hicieron más, se siguen mirando todas las del plan. Con eso, "sin datos" baja de 45 a 19 en los mismos datos.
**Límites:** una sola persona; se usó el plan de hoy para sesiones viejas, que pudieron tener otro. Las sugerencias de subir casi no cambian en este historial (no se llegó al tope de reps), así que esto habilita la progresión pero no demuestra que mejore el resultado. El 3 es criterio propio. No cambia las series planificadas ni el volumen.

## D-136 · Un día flojo no baja el peso de referencia
Pedido con datos reales: en tres sesiones marcadas como flojas se usó bastante menos peso y la app tomaba ese peso como nuevo punto de partida. Ahora, si las últimas veces de un ejercicio fueron en un día flojo **y** con menos peso, la sugerencia parte de la última sesión normal (`src/engine/lowDay.ts`).
- Día flojo: sueño y energía bajos (D-49), "a duras penas", o un factor de los que ya frenan las subidas (dormí mal, estrés, comí poco, enfermo, alcohol). El calor y el poco tiempo, solos, no.
- Si la sesión normal tiene más de 28 días, se sugieren aquellas reps con 10 % menos (nunca por debajo de lo del día flojo). Con más de 56 días, o más de 3 veces flojas seguidas, vale lo último.
- No se aplica si hoy también es un día flojo, en deload o en una vuelta tras una pausa (se parte de lo último), ni si en esos días hubo molestia o dolor (manda D-52).
- Se avisa en la tarjeta del ejercicio, en "¿Por qué esta sugerencia?" y en el historial. La calibración usa la misma regla. Récords, tendencias y volumen no cambian. Sin campos nuevos en los datos.
**Límites:** 28, 56, 3 y 10 % son criterio propio, con una sola persona y tres sesiones; depende de que se marque cómo se llega.

## D-137 · Sumar, renombrar y quitar días del plan
En Plan → "+ Agregar un día" se elige un día de la semana libre y se arma la rutina desde cero o partiendo de un día prearmado (Full Body, torso, pierna, empuje, tirón, pecho, brazos…). Al editar el plan, cada día se puede renombrar o quitar entero.
- No se guarda un día vacío ni dos en el mismo día de la semana. No se puede quitar el último, ni cambiar días con una sesión en curso. Antes de quitar uno se guarda una copia local (D-123) y, si había una plantilla del bloque siguiente, también se saca de ahí. El historial queda.
**Límites:** el día nuevo no recalcula las series del resto de la semana (se ve en "Reparto de la semana"). Las sesiones de un día quitado figuran en el diagnóstico como "sin día de plan".

## D-138 · Planes prearmados con recomendación
"Armar un plan nuevo" pasa de un solo reparto por cantidad de días a una biblioteca (`src/engine/splits.ts`): Full Body (1, 2, 3 días y corto), Upper Lower, Push Pull Legs (3 y 6), Bro Split (4 y 5), Arnold, mixtos, fuerza (3 y 4) y glúteos y piernas (3 y 4). Cada uno dice cómo es la semana, a favor, en contra, para quién y en cuántos días trabaja cada zona. También "Empezar de cero".
- **Recomendación:** según objetivo, días, experiencia y poco tiempo, con las razones a la vista. Prefiere usar los días disponibles y que pecho, espalda y pierna trabajen dos veces; a quien recién empieza no le ofrece primero ni Bro Split, ni 5 o más días, ni fuerza; para mantener, menos días. El objetivo arranca según la fase del bloque, pero elegirlo no la cambia.
- **Ejercicios:** los tuyos más usados (D-118). Si falta alguno para un hueco se toma del catálogo, según el equipo que se deduce de los tuyos, se marca "nuevo" y se crea recién al guardar. Todo se puede cambiar antes de usarlo.
- **Series:** 3 como máximo por ejercicio con poco tiempo o si recién empezás; si no, 4. Los rangos de reps que ya habías ajustado se conservan.
- **Fuerza:** 4 a 6 reps solo en sentadilla y presses planos o verticales con barra o disco, que van primero y se repiten en vez de rotar.
- El alta (D-132) usa la misma biblioteca, con los planes que ocupan los días elegidos.
**Límites:** textos, puntajes y repartos son criterio propio, sin validar por un profesional. Con las mismas series semanales, la diferencia entre repartos suele ser chica, y la pantalla lo dice. Los minutos son una estimación (descanso + 45 s por serie + 8). Los planes de fuerza no usan porcentajes ni periodización propia y no alargan los descansos solos. No se tienen en cuenta las molestias activas al elegir ejercicios.

## D-139 · Comida y macros según altura, peso y objetivo
Pedido explícito. Plan → "Comida y macros" (`/comida`, `src/engine/macros.ts`): con altura, peso, año de nacimiento, sexo (se puede no decir) y actividad, muestra el IMC con su aclaración y las calorías, proteína, carbohidratos, grasas y fibra para cuatro objetivos.
- **Gasto:** Mifflin-St Jeor × (1,3 / 1,45 / 1,65 según el día + 0,04 por cada día del plan). Sin sexo indicado, el punto medio. Si hay calorías anotadas (D-117) y 3 semanas de peso desde una semana después, se usa el **gasto real** (lo comido menos 7700 kcal por kg de cambio), salvo que difiera más de 40 % de la fórmula.
- **Objetivos:** ganar músculo +10 %, 1,8 g/kg de proteína; recomponer 0 % (era −8 %, D-140), 2,0; mantener 0 %, 1,6; bajar grasa −20 %, 2,2. Grasas 0,8 a 0,9 g/kg y al menos 20 % de las calorías; el resto, carbohidratos. Los g/kg no cuentan el peso por encima de IMC 30.
- **Frenos:** al recortar no baja del gasto en reposo ni de 1500 kcal (1200 en mujeres); con IMC menor a 20 no ofrece recortar; a menores de 18 no les sugiere nada; avisa a quién no le sirve (embarazo, lactancia, diabetes, problema renal, trastorno alimentario).
- "Empezar a comer esto" anota las calorías en `settings.nutrition`, así el ajuste por peso de D-117 sigue desde ahí. El objetivo arranca según la fase del bloque, pero elegirlo no la cambia. Campo nuevo opcional `settings.body`, sin migración; queda en el dispositivo y en los backups.
**Límites:** pautas generales y criterio propio, sin validar por un nutricionista. La fórmula puede errar 10 % o más; el IMC no distingue músculo de grasa; no hay registro de comidas ni se verifica lo que se come. Los alimentos son porciones de referencia con valores aproximados.

## D-140 · Que comida, plan y molestias no se contradigan
- **Objetivo y fase:** si el objetivo elegido en Comida y macros no coincide con la fase del bloque, se avisa y se puede pasar el bloque a la fase que corresponde (músculo → Bulk, bajar grasa → Cut, recomponer y mantener → Mantenimiento). Nunca cambia sola. Recomponer pasa de −8 % a 0 % con 2,0 g/kg de proteína: con déficit, el peso bajaba más rápido de lo que Mantenimiento espera y la app habría pedido sumar calorías.
- **Molestias al armar un plan:** los ejercicios que cargan mucho una zona con molestia activa salen marcados, y al cambiar o sumar aparecen primero los que no la cargan. El armado no se altera: la molestia es temporal y el plan no, y D-77 ya propone en Plan ajustes que se deshacen.
- **Arreglo:** al reemplazar el plan o quitar un día quedaban anotados los ajustes por molestia del plan viejo; "Volver el plan a como estaba" podía cambiarle las series al nuevo y los ajustes viejos tapaban propuestas. Ahora se olvidan (la molestia sigue anotada).

## D-141 · Hoy tengo X minutos
Pedido explícito. Reemplaza al chip "Poco tiempo hoy" (D-53) en la pantalla previa a empezar: "¿Cuánto tiempo tenés?" con 30, 45, 60 y 75 minutos; se ve qué queda y qué no antes de arrancar (`src/engine/timeCap.ts`).
- **Ritmo:** mediana de tus últimas 8 sesiones (con 5 o más series y 20 minutos o más) entre el tiempo real (D-114) y "descanso + 45 s por serie de trabajo". En el backup del 24/12 da 1,8: unos 4,5 minutos por serie contando aproximaciones y cambios de máquina. Con menos de 3 sesiones, 1,4.
- **Recorte:** opcionales; series de a una hasta 2 por ejercicio; aislados ya cubiertos por otro; compuestos repetidos (mismo músculo principal que otro que queda); los demás aislados; los otros compuestos. Lo que sobra vuelve como series. A igualdad sale el último del plan. Siempre queda uno.
- Se guarda en `session.timeCap` (opcional, sin migración). El avance y el resumen cuentan lo de hoy; lo que quedó afuera aparece pendiente en Sesión extra. Con recorte no se aplica la serie de más o de menos de D-93.
- `short` queda solo para leer sesiones viejas.
- El tiempo que se muestra al armar un plan (`dayMinutes`) usa ahora el mismo cálculo: antes se quedaba corto.
**Límites:** con 2 series un ejercicio no alcanza para subir de peso (D-135 pide 3): esa vez se mantiene. El ritmo supone que entrenás como siempre; no cuenta que con apuro podrías ir más rápido.

## D-142 · La app se llama Gorila
Pedido explícito. Nombre, ícono (vector de la imagen que hizo Facu) y acento naranja del logo en los temas Oscuro y Claro, en lugar del lima de D-54. Los demás temas no cambian.
- **No cambia** la dirección (`/gym/`), la base `gym`, las claves `gym.*` ni el formato y nombre de los backups (`gym-backup`): son la identidad de los datos en el celular. Renombrarlos haría que la app arranque vacía o que no lea backups viejos.
