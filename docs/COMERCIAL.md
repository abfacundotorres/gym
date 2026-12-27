# Versión comercial (rama `comercial`)

En evaluación: no se mergea a `main` ni se publica sin que Facu lo pida. Cliente: entrenadores con sus alumnos.

## C-01 · Conexión entrenador-alumno
- **Servidor:** Cloudflare Worker + D1 (`server/`), en el mismo dominio que la app, así la CSP sigue en `connect-src 'self'`. Contrato compartido y validado con zod en `src/coach/protocol.ts`.
- **Sin mails ni contraseñas:** cada dispositivo canjea un código de un solo uso (vence a los 7 días) por un token. La administración crea entrenadores; el entrenador invita alumnos. Un alumno usa **un celular** (conectar otro desconecta el anterior); un entrenador, dos.
- **La app sigue siendo offline:** se entrena sin internet y se sincroniza sola al abrir, al volver, al recuperar conexión y al cambiar una sesión terminada. Sin conexión con un entrenador no hace ningún pedido.
- **Celular nuevo:** el alumno pide otro código y recupera ejercicios y sesiones (no peso corporal, ajustes, bloque ni plan propio).
- El token vive en `localStorage`, no en la base: no viaja en los backups.

## C-02 · Lo que hace cada uno
- **Entrenador** (`/alumnos`): lista con última sesión, sesiones en 7 días y estado del plan; ficha con sesiones por semana, cambio de e1RM y detalle; editor de plan (proponer, copiar de otro alumno, a mano, rango de reps, ejercicios propios).
- **Alumno:** ve "X te mandó un plan" y lo usa con un toque; no se aplica solo. Sus ejercicios y su historial no se pisan, y se guarda copia del plan anterior.

## C-03 · Si el entrenador o gimnasio no paga
- Cada cuenta tiene `paid_until`. Al vencer hay **7 días de gracia**: todo anda y solo el entrenador ve el aviso. Después no puede entrar y **sus alumnos no pueden empezar sesiones**. `pausar` corta sin gracia.
- Lo que no se corta: terminar la sesión en curso, ver el historial y exportar. Las sesiones pendientes se siguen recibiendo. Al alumno se le dice que la cuenta no está activa, no por qué. Al pagar, vuelve solo.
- **Sin internet:** el celular lleva un permiso de hasta 14 días, que nunca pasa del corte ya conocido. El vencimiento se cumple aunque esté offline; una pausa a mano se nota al conectarse o, a más tardar, a los 14 días.
- **Sin código no se entrena:** si no, bastaría con desconectarse. `VITE_SOLO=1` compila la versión sin esa exigencia (la usan los tests de la app de siempre; no publicarla).
- **Límites:** 7 y 14 días son criterio mío. Es una app web: alguien técnico puede saltearlo tocando el almacenamiento, y atrasar el reloj del celular estira el permiso. El uso propio del entrenador (sin alumnos) no se corta.

## C-05 · Versión para particulares: 14 días gratis y después pago, sin servidor
Pedido de Facu: una prueba gratis y después una cuota mensual, sin guardar datos personales. Quedó en **14 días gratis y $8.000 por mes con débito automático** (27/12): en la primera semana cada rutina se hace una vez, y las sugerencias de peso se aprecian recién al repetirla. Se compila con `VITE_VENTA=1` y no usa la API ni muestra nada de entrenadores.
- **Número:** cada instalación tiene uno al azar (`AB12-CD34`). No es un dato personal y no viaja en los backups.
- **Prueba:** 14 días desde que se aceptan las condiciones (C-09), o desde la sesión más vieja hecha con la app (borrar todo e importar el backup no la reinicia). Aviso en Hoy los últimos 5 días y 3 días de más al vencer. Se guarda el día más nuevo en que se abrió: atrasar el reloj no devuelve días.
- **Al cortarse:** no se empiezan sesiones (tampoco extra). Se puede terminar la que está en curso, ver el historial y exportar.
- **Código:** quien cobra firma "este número, hasta tal día" (ECDSA P-256) y la app lo comprueba sin internet con la clave pública. No sirve en otro celular. Se pega el mensaje entero; el link también anda, salvo en iPhone, donde abre Safari y no la app instalada.
- **Panel (`#/panel`):** crea la clave, arma los códigos desde el mensaje del cliente y lleva la lista de vencimientos. Que cualquiera pueda abrirlo no importa: sin la clave privada los códigos no sirven. Todo vive en ese dispositivo; la copia se guarda a mano. **La clave privada nunca va al repo ni por chat.** La de `e2e/fixtures/` es solo de prueba: no publicarla como `VITE_CLAVE`.
- Un código no se puede anular: dura hasta su fecha.
- Los 5 días de aviso y los 3 de más son criterio mío.

## C-06 · Es un registro, no un profesional
En esa versión el aviso empieza diciendo que no hay un profesional del otro lado, que los números salen de una cuenta sobre lo cargado y que nadie los revisa. Se saca todo lo de comida (macros, calorías, proteína). Las cargas sugeridas y los planes quedan. Página de condiciones y privacidad (`#/condiciones`): es un borrador mío, sin revisar por un abogado.

## C-07 · Mes a mes o débito automático, y botones de baja y arrepentimiento
- Si están cargados `VITE_PAGO` y `VITE_SUSCRIPCION`, la persona elige; con uno solo, no se pregunta. El débito lo hace Mercado Pago con un plan de suscripción creado desde su web. **La app no se entera de los pagos:** en los dos casos hay que mirar que la plata haya entrado y mandar el código.
- El precio está en dos lugares: `VITE_PRECIO` (lo que se muestra) y el plan de Mercado Pago (lo que se cobra). Cambiar los dos.
- Un código no se anula: con débito, dar códigos de varios meses arriesga los meses no cobrados si la persona se da de baja.
- "Botón de baja de servicio" y "Botón de arrepentimiento" en Hoy, en Ajustes, donde se paga y dentro de los términos (C-10). Arman un pedido con número (`P-XXXXXX`) para WhatsApp; el panel lo reconoce, recuerda cancelar o devolver en Mercado Pago y arma la respuesta. **Hay que contestar dentro de las 24 horas.** Se hizo a partir de resúmenes de la Disposición 954/2025, sin leer el texto oficial: que lo revise un abogado.

## C-08 · Se llama Gorila
Nombre elegido por Facu. La versión para particulares tiene nombre e ícono propios (vector de una imagen que hizo Facu, en `public-venta/icons/`) y el naranja del logo como color principal en los temas Oscuro y Claro; la personal sigue siendo "Gym" con la pesa. `public-venta/` reemplaza entera a `public/` en ese build: si se agrega un archivo en una, ver si va en la otra. Falta: buscar la marca en el INPI y no parecerse al logo de otro.

## C-09 · Aceptar las condiciones, objetivo, días y planes sugeridos
Pedido de Facu para la versión para particulares.
- **"Sí, acepto":** después de la bienvenida van las condiciones enteras y el botón. Sin tocarlo no se abre ninguna pantalla (tampoco importar un backup ni activar un código) **y no empiezan los 14 días**. Solo quedan abiertas las condiciones, los botones de baja y arrepentimiento y el panel. Se guarda la versión aceptada y la fecha junto al número de la instalación (`gym.acceso`), que recién ahí se crea. Si cambia el sentido del texto, subir `TERMS_VERSION`: se vuelve a pedir a todos.
- **Alta:** objetivo → cuántos días por semana (y cuáles) → experiencia y equipo → planes sugeridos para esos días, con el recomendado primero → ejercicios. La experiencia se pregunta antes de ofrecer planes porque cambia cuál conviene. Este orden vale también para la versión con entrenadores.
- **Aviso de salud:** donde se elige o se arma un plan se repite que es sugerido, que antes hay que consultar a un médico y revisarlo con un entrenador, y que no se entrene sin esa supervisión.
- **Límites:** la aceptación queda solo en el celular del cliente: quien cobra no tiene copia, así que sirve poco como prueba. El texto no lo revisó un abogado y no garantiza que exima de responsabilidad.

## C-10 · Entrada con menos fricción
Pedido de Facu, que instala la app al lado de cada persona y le cuenta el precio en el momento.
- La bienvenida ya no muestra el aviso de instalar, el precio ni los botones de baja y arrepentimiento. La pantalla siguiente tiene "Términos y condiciones" plegado y, abajo, lo que se declara con "Sí, acepto".
- Al pie de cada pantalla hay un "Términos y condiciones" que se abre en el lugar, y en Ajustes está la página entera con los dos botones.
- **Límites:** quien instale sin Facu al lado no ve el precio salvo que abra los términos, y en iPhone, si carga datos en Safari antes de instalar, no pasan a la app. Si se ofrece a distancia, volver a mostrar las dos cosas. Los botones de baja y arrepentimiento quedan a un toque más en la entrada: que el abogado confirme si alcanza.

## C-11 · La aceptación llega por WhatsApp
Pedido de Facu, para tener constancia. Con `VITE_WHATSAPP` cargado se pide nombre y apellido, y "Sí, acepto" abre WhatsApp con el mensaje escrito: quién, qué versión, qué día, qué declara y el número de la instalación. Sale del teléfono del cliente. El nombre no se guarda en la app.
- **No puede ser un solo toque:** WhatsApp no deja que una app mande mensajes en nombre de otro; la persona tiene que tocar enviar. La app tampoco se entera de si lo mandó: hay que mirar que haya llegado. Se puede reenviar desde Ajustes → Términos y condiciones (sin el nombre).
- Se declara: mayor de 18, sin lesión ni problema de salud que impida entrenar (o ya consultado), consultar a un médico y a un entrenador antes de seguir un plan, parar si algo duele, y que cuidar la salud es responsabilidad propia. La pantalla y el mensaje tienen que decir lo mismo.
- Esos chats son la constancia y tienen datos personales: no borrarlos ni compartirlos. El texto de cada versión de los términos queda en el historial del repo; si cambia el sentido, subir `TERMS_VERSION`.
- **Límites:** prueba que la persona aceptó, no que el texto alcance. Que lo revise un abogado.

## Publicar la versión para particulares
Necesita su propio dominio (otra base en el navegador, separada de la app personal) y un hosting que acepte uso comercial: GitHub Pages no es para eso. Cloudflare Pages conectado al repo, desde su panel web:
1. Workers & Pages → Create application → **Pages** (no Worker) → conectar con Git, con acceso solo a este repo. Production branch: `comercial`. El nombre del proyecto queda en la dirección (`nombre.pages.dev`).
2. Comando de compilación `npm run build:venta`, carpeta de salida `dist`.
3. Variables: `VITE_CLAVE` (clave pública del panel), `VITE_WHATSAPP` (solo números, `54911…`), `VITE_PAGO` (link `https://…` o alias; **vacío para ofrecer solo débito**), `VITE_SUSCRIPCION` (link `https://…` del plan de Mercado Pago), `VITE_PRECIO` (8000). Se ven en la app publicada: no poner secretos.
4. Ni bien esté creado: Settings → Builds → Branch control → Preview branch: **None**. Si no, publica también las otras ramas, incluida la app personal.
5. Abrir `#/panel` en esa dirección, crear la clave, guardar la copia, cargarla en `VITE_CLAVE` y volver a publicar.

Desde ahí, **cada push a `comercial` le llega a los clientes**. Si cambia la dirección, los clientes pierden los datos salvo que importen su backup, y necesitan otro código.

## Datos y privacidad
Al servidor van: nombre que pone el entrenador, ejercicios, y de cada sesión terminada solo fecha y horario, ejercicios, series, pesos, reps, RIR y descansos. El alumno lo lee antes de conectarse. Desconectarse o ser sacado borra sus sesiones y ejercicios del servidor; el plan y el nombre quedan hasta que el entrenador lo saque.

**C-04 · Sin datos de salud ni notas del alumno** (pedido de Facu). No salen del celular: molestias, agujetas, sueño, energía, factores del día (enfermo, alcohol…), "a duras penas", pump y carga por músculo, notas (de sesión, ejercicio y serie), aclaración de seguridad y zonas de un ejercicio, `setsDelta`, peso corporal, calorías, molestias por zona y ajustes.
- Es una lista de lo permitido (`src/coach/share.ts`) que aplican el celular y también el servidor: un campo nuevo no viaja hasta agregarlo ahí.
- Costo: el entrenador no se entera de una molestia por la app. Al cambiar de celular vuelve el historial sin esos datos (sí están en el backup), y una sesión con dolor o agujetas pasa a contar como cualquier otra para sugerir la carga.
- Siguen siendo datos personales: nombre, y cuándo y cómo entrena. Los nombres de ejercicios propios y de los días, y el nombre del alumno, son texto libre.

**Pendiente antes de tener alumnos reales:** política de privacidad, revisión legal (Ley 25.326) y copias de la base.

## Probar en local
1. `npm run build`
2. `npm run api -- --var ADMIN_SECRET:una-clave-larga-de-prueba` (API en el puerto 8787, con base local)
3. `npm run preview` (la app; reenvía `/api`)
4. `ADMIN_SECRET=una-clave-larga-de-prueba npm run admin -- alta "Nombre" 30` devuelve el código del entrenador.

Administración: `listar`, `codigo ID`, `pago ID 2027-01-31` (pagó hasta ese día; `libre` = no vence), `pausar ID` (corte inmediato), `activar ID`, `tope ID 50`.

## Publicar (cuando se decida)
Cuenta de Cloudflare → `wrangler d1 create gym-entrenadores` y poner el `database_id` en `server/wrangler.jsonc` (los comandos `wrangler` van con `-c server/wrangler.jsonc`) → `wrangler d1 migrations apply gym-entrenadores --remote` → `wrangler secret put ADMIN_SECRET` (16 caracteres o más, al azar) → `npm run build` con `BASE=/` → `wrangler deploy`. Nunca en `abfacundotorres.github.io` (compartiría la base local con la app personal).

## Límites conocidos
Sin cobro (se pausa a mano), sin notificaciones push ni mensajes, sin plantillas ni notas por ejercicio en el plan, sin límite de intentos por IP (los códigos tienen unas 8×10¹⁴ combinaciones). El borrador del plan se pierde al salir sin mandarlo. Si se borra una sesión en el celular, sigue en el servidor. No probado en celulares reales ni en Cloudflare publicado.
