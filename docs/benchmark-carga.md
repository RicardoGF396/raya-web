# Benchmark de carga: qué tan rápido llegan los datos al admin

Fecha: 26 de diciembre de 2026. Alcance: `raya-web` (admin) y `raya-api`.

## Resumen

La lentitud no venía del navegador sino de **cuántas veces la API va a la base de datos por cada
petición**. Las funciones de Vercel corren en `iad1` (Virginia) y la base de Supabase está en
`us-east-2` (Ohio), así que cada consulta cuesta un viaje de ida y vuelta entre regiones (~12 ms).
Algunos endpoints hacían de 12 a 26 viajes en serie. A eso se sumaban, en la web, cascadas
(pedir la semana, *esperar a que se pinte*, y solo entonces pedir sus gastos) y un preflight CORS
repetido cada 5 segundos.

| Lo que siente Normis (mediana, navegador, ver método) | Antes | Después | Cambio |
| --- | ---: | ---: | ---: |
| Abrir **Gastos** desde el menú (cursor sobre el enlace ~¼ s y clic) | 293 ms | 57 ms | −81 % |
| Abrir **Resumen** desde el menú | 502 ms | 162 ms | −68 % |
| Abrir **Obras** desde el menú | 270 ms | 71 ms | −74 % |
| Abrir **Trabajadores** desde el menú | 383 ms | 129 ms | −66 % |
| Recargar **Asistencia** (F5, código ya en caché) | 1,052 ms | 650 ms | −38 % |
| Recargar **Resumen** | 1,526 ms | 799 ms | −48 % |
| JS a descargar para abrir la captura en celular (primera vez) | 472 KB | 297 KB | −37 % |

Con las funciones en `cle1`, junto a la base (ya configurado, entra con el siguiente deploy), la
recarga de Asistencia bajaría a ~428 ms y la de Resumen a ~532 ms (estimado, ver abajo).

## Método

Nada se midió contra los datos reales: la base de producción quedó solo para dos sondas
públicas sin sesión, y todo lo demás se corrió en local con datos ficticios.

### Entorno

- MacBook (Apple Silicon), Node 24, Chromium headless de Playwright 1.66.
- **Base de datos local**: contenedor Postgres 17 (imagen de Supabase) con las migraciones de
  `raya-api` y datos inventados a escala de Normis: 6 residentes, 24 obras, 300 trabajadores
  (330 líneas de pago), 10 semanas (8 cerradas con su copia guardada, 2 abiertas), 18,810 días
  de asistencia, 40 gastos, 10 acuerdos y 30 conceptos por semana, 12 links.
- **Latencia simulada** con un proxy TCP que retrasa cada paquete:
  - API ↔ BD: **+12 ms** de ida y vuelta, lo que separa `iad1` de `us-east-2`.
    Variante `cle1`: ~1–3 ms. Variante sin latencia: 0 ms (CPU pura).
  - Navegador ↔ API: **+150 ms** de ida y vuelta. Es lo que mide esta máquina contra producción
    después del TLS: ~75 ms al edge de Vercel y ~75 ms más hasta la función en `iad1`.
- Prisma con `connection_limit=1`, como en producción (las consultas de una petición van en serie).
- Sesión ficticia: un JWT firmado por un JWKS local; la web y la API apuntan solo a servicios
  locales, ni Supabase Auth real ni la base real.
- **Antes** = `raya-api@c3d8362` y `raya-web@0840373`. **Después** = `raya-api@dfaadf7` y
  `raya-web@3361329`. Las dos versiones se extrajeron con `git archive` a carpetas aparte, así que
  las mediciones no incluyen cambios sin commit de nadie.

### Qué se midió

1. **API por endpoint**: 2 peticiones de calentamiento y luego 20 medidas; se reportan la mediana y
   el p95. Además se contaron los **viajes a la BD** por petición: las escrituras del cliente
   hacia Postgres que registra el proxy.
2. **Equivalencia**: se guardaron las respuestas de 48 peticiones (todas las pantallas, 3 semanas,
   4 obras) antes y después de cada cambio de la API. Salieron idénticas byte a byte. La única
   diferencia es el orden de links con el mismo `createdAt` exacto, un empate que solo existe en
   los datos ficticios.
3. **Navegador**: builds de producción servidos con caché de assets como en Vercel. Por pantalla,
   10 repeticiones de:
   - *recarga*: `goto(url)` hasta que la tabla muestra datos (mide desde el inicio de la navegación);
   - *menú con cursor*: desde Asistencia recién cargada, el cursor reposa 250 ms sobre el enlace y
     luego hace clic; se mide del clic hasta ver datos;
   - *menú clic directo*: el mismo recorrido sin esa pausa.
4. **Bundle**: con el manifest de Vite se calculó, por pantalla, el JS (gzip) que descarga una carga
   en frío: la entrada más todo su árbol de imports estáticos.
5. **Producción, sin sesión**: `curl` a `/api/v1/health` (una consulta `SELECT 1`), a `/` (sin BD)
   y a una ruta protegida sin token (401). El *Vercel Security Checkpoint* cortó la ráfaga
   después de unas 70 peticiones, y no se insistió.

## Resultados

### Producción (sondas públicas, antes de los cambios)

Cada petición abre una conexión TLS nueva desde esta máquina (edge `sfo1`) y llega a la función
en `iad1`.

| Petición | n | Mediana | p95 |
| --- | ---: | ---: | ---: |
| `GET /api/v1/health`, primera de la serie (arranque en frío) | 1 | 2,125 ms | — |
| `GET /api/v1/health` (función ya caliente, 1 consulta) | 25 | 385 ms | 1,056 ms |
| `GET /api/v1/sites` sin token (401, sin BD) | 25 | 310 ms | 794 ms |
| `GET /` (sin BD) | 25 | 314 ms | 334 ms |

Lectura: ~300 ms son red, TLS y el salto edge → `iad1`, y no dependen de la base. Un solo
`SELECT 1` suma ~70 ms de mediana. Un arranque en frío cuesta ~2 s, pero Fluid compute ya está
activado, así que pasa poco. Con 12 a 26 consultas por petición, la base era lo que dominaba.

### API por endpoint (local, +12 ms por viaje a la BD, 20 corridas)

| Endpoint (pantalla) | Viajes BD antes → después | Mediana antes → después | p95 antes → después | Solo CPU (0 ms) antes → después | Después en `cle1` (est.) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `GET /weeks/overview` (Gastos, Acuerdos, Resumen, Semanas, Asistencia) | 26 → 12 | 477 → 240 ms | 486 → 247 ms | 65 → 54 ms | 82 ms |
| `GET /weeks/:id/progress` (Asistencia, panel de obras) | 12 → 6 | 285 → 134 ms | 292 → 141 ms | 100 → 43 ms | 58 ms |
| `GET /weeks/:id/attendance` (Asistencia, grid) | 9 → 4 | 147 → 73 ms | 151 → 77 ms | 4 → 5 ms | 16 ms |
| `GET /weeks/:id/payroll` (Semana) | 14 → 6 | 254 → 117 ms | 272 → 124 ms | 20 → 23 ms | 37 ms |
| `GET /weeks/:id/reports/summary` (Resumen) | 16 → 7 | 284 → 133 ms | 298 → 140 ms | 20 → 22 ms | 41 ms |
| `GET /weeks/:id/reports/site-payroll` | 16 → 8 | 286 → 156 ms | 302 → 165 ms | 26 → 28 ms | 48 ms |
| `GET /weeks/:id/reports/envelopes` | 18 → 9 | 327 → 170 ms | 347 → 183 ms | 28 → 28 ms | 49 ms |
| `GET /weeks/:id/reports/attendance` | 22 → 11 | 405 → 209 ms | 421 → 213 ms | 41 → 40 ms | 65 ms |
| `GET /workers?page=1…` (Trabajadores) | 8 → 4 | 129 → 73 ms | 133 → 75 ms | 4 → 9 ms | 20 ms |
| `GET /expenses?weekId=` (Gastos) | 3 → 1 | 53 → 17 ms | 55 → 17 ms | 2 → 2 ms | 4 ms |
| `GET /agreements?weekId=` (Acuerdos) | 2 → 1 | 30 → 19 ms | 33 → 21 ms | 1 → 1 ms | 4 ms |
| `GET /pay-items?weekId=` (Semana) | 4 → 1 | 65 → 17 ms | 68 → 21 ms | 2 → 1 ms | 4 ms |
| `GET /access-links` (Links) | 4 → 1 | 63 → 20 ms | 66 → 20 ms | 2 → 1 ms | 4 ms |
| `GET /sites` (Obras, Asistencia, Trabajadores) | 2 → 1 | 35 → 20 ms | 37 → 22 ms | 1 → 1 ms | 4 ms |
| `GET /supervisors`, `/positions`, `/usage`, `/health`, `/weeks?date=` | sin cambio (1–2) | 17–34 ms | — | <2 ms | 3–8 ms |

Con 0 ms de latencia todos los endpoints responden en milisegundos salvo `progress` y `overview`.
**No hay consultas lentas** que pidan índices: el costo está en el número de viajes, no en la
duración de cada consulta.

### En el navegador (local, +150 ms navegador ↔ API, +12 ms API ↔ BD, 10 corridas)

| Pantalla | Recarga, mediana (p95) antes | Recarga después | Menú con cursor antes | Menú con cursor después | Menú clic directo antes | Clic directo después |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Asistencia | 1,052 (1,372) | **650** (669) | — (pantalla de partida) | — | — | — |
| Gastos | 995 (1,238) | **665** (677) | 293 (453) | **57** (103) | 448 (463) | **223** (255) |
| Acuerdos | 1,120 (1,148) | **663** (682) | 405 (447) | **50** (50) | 273 (280) | **215** (230) |
| Resumen | 1,526 (1,546) | **799** (817) | 502 (518) | **162** (164) | 523 (545) | **361** (362) |
| Semanas | 699 (1,129) | **484** (497) | 50 (67) | 49 (50) | 79 (91) | 78 (93) |
| Obras | 283 (463) | **233** (242) | 270 (464) | **71** (88) | 293 (473) | **256** (303) |
| Residentes | 245 (412) | **199** (222) | 232 (392) | **50** (66) | 254 (430) | **236** (312) |
| Trabajadores | 398 (667) | **320** (370) | 383 (550) | **129** (151) | 399 (593) | **361** (416) |
| Links | 304 (535) | **199** (217) | 389 (434) | **50** (343) | 415 (458) | **261** (352) |

Todos los tiempos están en ms. "Menú con cursor" es el caso normal con mouse: el cursor llega al
enlace un momento antes del clic. ~50 ms es el piso, el tiempo de pintar la pantalla con datos
ya en caché. Semanas ya estaba en caché porque Asistencia pide la misma lista de semanas.

**Estimado con las funciones en `cle1`** (mismo procedimiento, +1–3 ms API ↔ BD): recarga de
Asistencia 428 ms, Gastos 479, Acuerdos 473, Resumen 532, Semanas 297, Trabajadores 275 (medianas).
En el menú con cursor, Resumen baja de 162 a 66 ms y Trabajadores de 129 a 79.

### JS descargado en una carga en frío (gzip)

| Pantalla | Antes | Después |
| --- | ---: | ---: |
| Captura en celular `/c/:token` | 472 KB | **297 KB** |
| Entrar `/entrar` | 472 KB | **276 KB** |
| Asistencia | 472 KB | **376 KB** |
| Gastos, Acuerdos, Resumen, Semanas, Obras, Residentes, Trabajadores, Links | 472 KB | 419–434 KB |
| Semana (`/semanas/:id`) | 472 KB | 439 KB |

Las pantallas admin comparten casi todo (Base UI de `rgf-ds`, la tabla, los íconos), así que en
ellas el ahorro es chico. La ganancia real del code-splitting es que el celular y el login ya no
cargan el admin, y que el código de cada pantalla se descarga al pasar el cursor por su enlace.
Los assets llevan hash y caché permanente, así que esto solo pesa en la primera visita después
de cada deploy.

## Qué se cambió

### raya-api (4 commits, sin push)

| Commit | Cambio | Efecto medido |
| --- | --- | --- |
| `0349475` | Prisma `relationJoins`: cada `include` viaja en la misma consulta que su padre (JOIN) en lugar de una consulta por relación. | Los viajes a la BD bajan a la mitad o menos en todas las pantallas (grid 9→4, nómina 14→6, reportes 16–22→7–11). Respuestas idénticas. |
| `7c23b80` | `/weeks/overview` ya no carga la copia completa de cada semana cerrada (~55 KB comprimidos cada una, con todas las personas) para mostrar tres números: los totales se leen dentro de Postgres con una sola consulta. | Deja de crecer una nómina completa por cada semana cerrada. Con 8 semanas cerradas: 0 ms 65→54 ms; con 52 en un año, antes se leerían ~2.8 MB (comprimidos) por petición. |
| `598e264` | El panel de obras construía las filas de cada obra recorriendo **todas** las líneas de pago (obras × personas). Ahora cada obra recibe solo las líneas que pueden tener fila en ella, exactamente las que se conservaban. | CPU de `/progress` 100→43 ms. Prueba de equivalencia con movimientos y firmas. |
| `dfaadf7` | `Access-Control-Max-Age: 7200` en CORS. | Cada GET de la web lleva `Authorization`, así que el navegador manda antes un OPTIONS. Sin este encabezado lo repetía cada 5 s: un viaje extra de ~150 ms delante de casi cada lectura. Ahora uno por URL cada 2 h. |

### raya-web (4 commits sobre `0840373`, sin push)

| Commit | Cambio |
| --- | --- |
| `57caf7f` | Cada consulta se define una sola vez con `queryOptions` (clave, ruta y `staleTime`), para que la precarga y la pantalla pidan lo mismo. |
| `8f1d2e7` | "Qué semana se muestra" (`pickWeek`) y "qué obra abre Asistencia" (`visibleSites`, `pickSite`) pasan a funciones puras compartidas. |
| `c60e5e7` | **Carga diferida y precarga.** Cada pantalla, el marco admin, el login y la captura son chunks propios. Cada pantalla declara sus primeras lecturas (`src/app/screens.ts`). Esas lecturas salen (1) al navegar, en paralelo con el código y **sin esperar a que se pinte** (se acaba la cascada semana → gastos), y (2) cuando el cursor reposa 80 ms sobre un enlace del menú, o el teclado o un dedo llegan a él. Si hay datos frescos no pide nada, y sin sesión tampoco. |
| `3361329` | `gcTime` de 30 min: volver a una pantalla la pinta al instante y refresca detrás, en lugar de mostrar un spinner tras 5 min. Obras, residentes y puestos con `staleTime` de 5 min, porque solo cambian desde esta app, que los vuelve a pedir al guardar. |

Las pruebas nuevas cubren qué lee cada precarga y que coincide con la pantalla, el retardo de
intención del cursor, el total de las semanas cerradas, la equivalencia del panel de obras y el
encabezado CORS.

## Qué no se hizo, y por qué

- **Las funciones en `cle1` aún no corren ahí.** La región del proyecto `raya-api` en Vercel ya es
  `cle1` (antes `iad1`), pero Vercel la aplica al siguiente deploy de producción. Se cambió en el
  proyecto y no con un `vercel.json`, porque un `vercel.json` también movería `raya-api-staging`,
  y su base puede estar en otra región. Para volver atrás: región `iad1` en Settings → Functions
  y redesplegar.
- **Push y deploy.** Los 8 commits están en `main` de cada repo, sin push. raya-web ya tenía 5
  commits sin push antes de esta tarea.
- **Índices de base de datos.** No hacen falta: sin latencia, todos los endpoints responden en
  milisegundos y ninguna consulta es lenta por sí sola. No se creó ninguna migración.
- **Consultas en paralelo dentro de una petición.** Con `connection_limit=1` (lo recomendado con
  el pooler de Supabase en serverless), Prisma las pondría en fila de todos modos.
- **Medir endpoints autenticados en producción.** Habría que entrar con tu sesión, y además el
  Security Checkpoint de Vercel bloquea las ráfagas desde scripts.
- **Cliente de Supabase solo de Auth** (`@supabase/auth-js` en lugar de `supabase-js`, ~25 KB gzip
  menos). Las dos versiones instaladas no coinciden (2.120 vs 2.121) y cambiar la clave de
  almacenamiento de la sesión podría cerrar la sesión de todos. No vale el riesgo por ese ahorro.
- **Íconos de Phosphor** (~170 KB sin comprimir en el chunk principal): cada ícono trae sus 6 pesos.
  Reducirlo pide cambiar cómo `rgf-ds` y la app importan íconos; es un cambio aparte.
- **`/weeks/overview` sigue calculando en vivo las semanas abiertas** (~5 viajes por semana
  abierta). Normalmente hay una o dos; guardar totales parciales metería un caché que se puede
  desincronizar de la nómina.
- **Pequeño retroceso de CPU**: `/workers` pasa de 4 a 9 ms con `relationJoins` (sin latencia).
  Con la latencia real gana de sobra: 129 → 73 ms.

## Cómo repetirlo

1. Postgres local: `docker run -d --name raya-bench-pg -e POSTGRES_PASSWORD=raya -p 54329:5432
   public.ecr.aws/supabase/postgres:17.6.1.067`, luego `npx prisma migrate deploy` con
   `DATABASE_URL`/`DIRECT_URL` apuntando a `localhost:54329` y `DOTENV_CONFIG_PATH=/dev/null`
   (para que nunca lea el `.env` de producción).
2. Datos ficticios a la escala de arriba y un JWKS local para firmar la sesión. La API se arranca
   con `SUPABASE_JWKS_URL` apuntando a ese JWKS.
3. Un proxy TCP con retardo entre API y BD (+6 ms por sentido) y otro entre navegador y API
   (+75 ms por sentido).
4. Las corridas de API, la comparación de respuestas, el cálculo del bundle y Playwright siguen los
   pasos de la sección *Método*. Los scripts de esta corrida quedaron fuera del repo, porque usan
   rutas y puertos locales.
