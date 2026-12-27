# Gym — PWA offline de seguimiento de entrenamiento

App personal (un usuario, Facu) para registrar series de hipertrofia y recibir
recomendaciones de carga con reglas determinísticas. 100% offline, sin backend.
Spec original: el prompt inicial. Decisiones tomadas: `docs/DECISIONES.md`.

## Dos ramas (importante)
- `main`: la app personal de Facu. Cada push a `main` se publica en su celular. Solo van cambios que pida para su app.
- `comercial`: ideas para vender la app (entrenadores, planes compartidos, cobro). Está en evaluación: **no se mergea a `main` ni se publica** sin que Facu lo pida.
- Los arreglos de la app personal van a `main` y después se traen a `comercial` (`git merge origin/main`), nunca al revés.
- Si algún día se publica `comercial`, tiene que ser en **otro dominio**: en `abfacundotorres.github.io` compartiría la base `gym` (IndexedDB) con la app personal y podría tocar sus datos.

## Servidor y entrenadores (solo en `comercial`)
- `docs/COMERCIAL.md`: decisiones C-xx, datos que viajan, cómo probar y publicar. `server/` = API (Cloudflare Worker + D1; `api.ts` la lógica, `index.ts` la entrada: ahí solo se exportan manejadores). `src/coach/` = contrato, conexión y sincronización. `src/features/coach/` = pantallas. Al servidor solo va lo que permite `src/coach/share.ts` (C-04): nada de salud ni notas del alumno. `src/engine/coachView.ts` = resumen de un alumno.
- "Cero requests" vale mientras no haya conexión con un entrenador; después, solo a `/api` del mismo dominio.
- Migraciones del servidor: agregar un archivo en `server/migrations/`, nunca editar los que ya están.
- **Versión para particulares** (`VITE_VENTA=1`, C-05 y C-06): sin servidor, 14 días gratis y después un código firmado por mes. `src/venta/` = reglas, códigos y configuración; `src/features/venta/` = pantallas y panel de cobro. `npm run build:venta` es lo que se publica. La clave privada nunca va al repo.
- `npm run api` (API local) y `npm run admin` (alta de entrenadores). Los e2e: `npm run build:e2e && npm run e2e` (compila tres versiones: la comercial, que exige código; `dist-solo`, la de siempre; y `dist-venta`, la de particulares).

## Stack
Vite 8 + React 19 + TypeScript (strict) + Tailwind 4 + vite-plugin-pwa (Workbox)
+ react-router (HashRouter) + Vitest + Dexie + dexie-react-hooks + zod (fake-indexeddb en tests).
E2E offline con @playwright/test (`e2e/`). Deploy estático en GitHub Pages por Actions.

## Comandos
- `npm run dev` — servidor de desarrollo (sin CSP, sin SW)
- `npm test` — Vitest (tests del motor y de datos)
- `npm run lint` — ESLint (incluye la regla de motor sin dependencias)
- `npm run build` — typecheck + build + service worker
- `BASE=/gym/ npm run build && npx vite preview --base /gym/` — probar como en Pages
- `BASE=/gym/ npm run build && npm run e2e` — test e2e offline (Playwright, contra el build)
- `node scripts/gen-icons.mjs` — regenerar PNG de íconos desde `public/icons/icon.svg` (`… gen-icons.mjs public-venta` para la versión en venta, "Gorila", C-08)

## Estructura
- `src/engine/` — lógica de negocio, **funciones puras de TS sin dependencias**
  (ESLint prohíbe imports que no sean relativos). Tests en `src/engine/__tests__/`.
- `src/data/` — Dexie (`db.ts`, migraciones: agregar `db.version(n)`, nunca editar las viejas),
  zod (`schemas.ts`), conversión del seed (`seedImport.ts`), backup/CSV (`backup.ts`),
  copia previa a migrar (`safety.ts`, `boot.ts`; al agregar `db.version(n)` subir `SCHEMA_VERSION`).
  Fixture de tests: `src/data/__fixtures__/seed.fixture.json`.
- Tipos de dominio: `src/engine/types.ts`.
- Motor (`src/engine/`): `validity` (qué cuenta para progresión), `progression` (doble progresión),
  `warmup`, `e1rm`, `prs`, `stagnation`, `volume` (series por músculo y rampa del objetivo dentro del bloque), `mrv` (techo de volumen personal según tus respuestas), `load` (unidades y carga comparable), `history`, `session`,
  `periodization` (semanas y pausas, deload, sugerencias, revisión de mesociclo), `blockLength` (largo sugerido del próximo bloque), `phaseTrend` (peso corporal contra la fase), `nutrition` (proteína y ajuste de calorías según la fase), `macros` (IMC, gasto estimado o real y macros por objetivo), `blockGoals` (metas de e1RM por bloque), `progress` (proyección del e1RM y lectura de las últimas 4 semanas), `blockCompare` (este bloque contra el anterior), `weeklyReview` (hasta 3 cambios concretos para la semana), `variants`, `readiness`, `lowDay` (un día flojo no baja el peso de referencia),
  `planEdit` (sumar, sacar y reordenar ejercicios del plan; ejercicio nuevo), `makeup` (qué quedó pendiente para una sesión extra), `catalog` (ejercicios listos para sumar y de partida), `onboarding` (alta sin datos: ejercicios y plan de partida según equipo y experiencia), `planBuilder` (armar un plan completo según tus días y prioridades), `splits` (planes prearmados: Full Body, PPL, Bro Split…, con pros, contras y recomendación), `effort` (meta de RIR por semana y por tipo de ejercicio), `rirTrust` (cruce del RIR cargado con las reps), `why` (por qué se sugiere esa carga), `exerciseGuide` (ficha de técnica por familia de ejercicio), `sessionTime` (duración real sin pausas largas y aviso de sesión larga), `timeCap` (tu ritmo real y recorte de la sesión a los minutos que tenés), `soreness` (agujetas antes de entrenar), `restart` (reiniciar el bloque tras una pausa larga), `deloadMix` (deload completo o liviano por ejercicio), `reactive` (señales de fatiga que adelantan el deload sugerido), `autoreg` (oferta de bajar el peso en vivo), `restGuide` (pisos de descanso entre series), `repGuide` (rango de reps sugerido por tipo), `factors` (dormí mal, calor, estrés… del día), `feedback` (pump y carga por músculo), `ramp` (series de hoy según cómo viene el músculo), `distribution` (avisos de frecuencia y volumen por sesión del plan), `fatigue` (presupuesto de fatiga por día y ejercicios que se saltean), `liveFatigue` (desgaste proyectado de la sesión en curso), `integrity` (chequeo de referencias y valores; el diagnóstico está en `data/diagnostic.ts`).
- `src/features/<pantalla>/` — pantallas.
- `src/ui/` — componentes reutilizables (Stepper, Chip, Segments, BottomBar, gráficos SVG propios). Estilo: D-54 (acento lima, Archivo empaquetada, utilidades `title`/`digits`/`eyebrow` en `src/index.css`).
- `src/lib/` — integración con el navegador (PWA, timer, wake lock, clipboard).
- `docs/DATA_FORMAT.md` — formato de export. `docs/DECISIONES.md` — supuestos y decisiones.
  `docs/SEGURIDAD.md` — modelo de amenazas y riesgos conocidos.

## Convenciones
- Español rioplatense en UI (es-AR), kg, fechas `dd/mm`. Fechas internas: `'YYYY-MM-DD'` local.
- Tono: mensajes cortos, neutros/positivos. Exclusiones = badge chico, sin sermones.
- Mobile first, una mano: botones grandes, `inputmode="decimal"`, sin scroll horizontal.
- Cero requests en runtime: nada de CDN/fuentes/analytics. CSP `connect-src 'self'` (inyectada en build).
- Pocas dependencias: sin librería de UI, de gráficos ni state manager.
- Un commit por hito, tests en verde. Supuestos nuevos → `docs/DECISIONES.md`.
- `seed.json` tiene datos personales: está en `.gitignore`, nunca se empaqueta.

## Hitos
- [x] H0 Esqueleto PWA (build, offline, CI, deploy)
- [x] H1 Datos (Dexie, seed, export/import JSON+CSV)
- [x] H2 Registro de sesión
- [x] H3 Motor + Historial
- [x] H4 Volumen y periodización
- [x] H5 Variantes, pulido, e2e offline
