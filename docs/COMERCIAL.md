# Versión comercial (rama `comercial`)

En evaluación: no se mergea a `main` ni se publica sin que Facu lo pida. Cliente: entrenadores con sus alumnos.

## C-01 · Conexión entrenador-alumno
- **Servidor:** Cloudflare Worker + D1 (`server/`), en el mismo dominio que la app, así la CSP sigue en `connect-src 'self'`. Contrato compartido y validado con zod en `src/coach/protocol.ts`.
- **Sin mails ni contraseñas:** cada dispositivo canjea un código de un solo uso (vence a los 7 días) por un token. La administración crea entrenadores; el entrenador invita alumnos. Un alumno usa **un celular** (conectar otro desconecta el anterior); un entrenador, dos.
- **La app sigue siendo offline:** se entrena sin internet y se sincroniza sola al abrir, al volver, al recuperar conexión y al cambiar una sesión terminada. Sin conexión con un entrenador no hace ningún pedido.
- **Celular nuevo:** el alumno pide otro código y recupera ejercicios y sesiones (no peso corporal, ajustes, bloque ni plan propio).
- El token vive en `localStorage`, no en la base: no viaja en los backups.

## C-02 · Lo que hace cada uno
- **Entrenador** (`/alumnos`): lista con última sesión, sesiones en 7 días, molestias y estado del plan; ficha con sesiones por semana, cambio de e1RM y detalle; editor de plan (proponer, copiar de otro alumno, a mano, rango de reps, ejercicios propios).
- **Alumno:** ve "X te mandó un plan" y lo usa con un toque; no se aplica solo. Sus ejercicios y su historial no se pisan, y se guarda copia del plan anterior.

## C-03 · Si el entrenador o gimnasio no paga
- Cada cuenta tiene `paid_until`. Al vencer hay **7 días de gracia**: todo anda y solo el entrenador ve el aviso. Después no puede entrar y **sus alumnos no pueden empezar sesiones**. `pausar` corta sin gracia.
- Lo que no se corta: terminar la sesión en curso, ver el historial y exportar. Las sesiones pendientes se siguen recibiendo. Al alumno se le dice que la cuenta no está activa, no por qué. Al pagar, vuelve solo.
- **Sin internet:** el celular lleva un permiso de hasta 14 días, que nunca pasa del corte ya conocido. El vencimiento se cumple aunque esté offline; una pausa a mano se nota al conectarse o, a más tardar, a los 14 días.
- **Sin código no se entrena:** si no, bastaría con desconectarse. `VITE_SOLO=1` compila la versión sin esa exigencia (la usan los tests de la app de siempre; no publicarla).
- **Límites:** 7 y 14 días son criterio mío. Es una app web: alguien técnico puede saltearlo tocando el almacenamiento, y atrasar el reloj del celular estira el permiso. El uso propio del entrenador (sin alumnos) no se corta.

## Datos y privacidad
Al servidor van: nombre que pone el entrenador, ejercicios, y sesiones terminadas completas (incluye notas, molestias, agujetas, sueño, energía y factores como enfermo o alcohol: **son datos de salud**). No van: peso corporal, calorías, molestias por zona ni ajustes. El alumno lo lee antes de conectarse. Desconectarse o ser sacado borra sus sesiones y ejercicios del servidor; el plan y el nombre quedan hasta que el entrenador lo saque.
**Pendiente antes de tener alumnos reales:** política de privacidad, revisión legal (Ley 25.326) y copias de la base.

## Probar en local
1. `npm run build`
2. `npm run api -- --var ADMIN_SECRET:una-clave-larga-de-prueba` (API en el puerto 8787, con base local)
3. `npm run preview` (la app; reenvía `/api`)
4. `ADMIN_SECRET=una-clave-larga-de-prueba npm run admin -- alta "Nombre" 30` devuelve el código del entrenador.

Administración: `listar`, `codigo ID`, `pago ID 2027-01-31` (pagó hasta ese día; `libre` = no vence), `pausar ID` (corte inmediato), `activar ID`, `tope ID 50`.

## Publicar (cuando se decida)
Cuenta de Cloudflare → `wrangler d1 create gym-entrenadores` y poner el `database_id` en `wrangler.jsonc` → `wrangler d1 migrations apply gym-entrenadores --remote` → `wrangler secret put ADMIN_SECRET` (16 caracteres o más, al azar) → `npm run build` con `BASE=/` → `wrangler deploy`. Nunca en `abfacundotorres.github.io` (compartiría la base local con la app personal).

## Límites conocidos
Sin cobro (se pausa a mano), sin notificaciones push ni mensajes, sin plantillas ni notas por ejercicio en el plan, sin límite de intentos por IP (los códigos tienen unas 8×10¹⁴ combinaciones). El borrador del plan se pierde al salir sin mandarlo. Si se borra una sesión en el celular, sigue en el servidor. No probado en celulares reales ni en Cloudflare publicado.
