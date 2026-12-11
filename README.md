## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

Skill propia del proyecto: `/add-game` (`.claude/skills/add-game/`). Genera la spec para añadir un juego real con leaderboard (desde `docs/references/started-games/` o nuevo), siguiendo SPEC 05 y 06; se implementa con `/spec-impl`. Admite `cat` ARCADE/PUZZLE/SHOOTER/VERSUS/RACING/FIGHTING/PLATFORMER/MAZE/RHYTHM/SPORTS/STRATEGY; el `color` no se elige: se deriva de la categoría con `CATEGORY_COLOR` (SPEC 15: ARCADE green, PUZZLE cyan, SHOOTER magenta, VERSUS yellow, RACING orange, PLATFORMER violet, FIGHTING red, MAZE blue, SPORTS lime, RHYTHM pink, STRATEGY silver), sin paso de ampliación de CHECK/`lib/games.ts`/CSS (BD, tipos y CSS ya admiten las 11). Con `disable-model-invocation` (no se invoca ni se precarga; `game-jam` lee sus archivos con Read); su "Modo game-jam" (no interactivo) lo aplica `game-jam` o se activa con `args` que empiezan por `game-jam:`.

Skill propia `/spec-impl-game` (`.claude/skills/spec-impl-game/`): implementa la spec de un juego siguiendo `/spec-impl` y después lanza, uno tras otro, los subagentes `skin-designer`, `mobile-porter` y `game-performance-booster`.

## Juegos y rutas

Juegos jugables: Asteroids, Tetris, Arkanoid, Snake y Frogger, cada uno con motor TS en `lib/<juego>/`, registrado en `lib/game-registry.ts` y con leaderboard en Supabase.

Rutas: `/` home · `/juegos` biblioteca · `/juegos/[id]` detalle · `/juegos/[id]/jugar` (el menú de fin enlaza a `/salon-de-la-fama?juego=<id>`; el estado del reproductor se reinicia al salir) · `/salon-de-la-fama` (`?juego=<id>` elige la pestaña inicial) · `/login` (SPEC 16: email o usuario + contraseña, Google/GitHub, recuperar contraseña, invitado) · `/perfil` (avatar, cambio de username, cambio de contraseña y eliminar cuenta (SPEC 19); el avatar del nav abre el menú Perfil / Cerrar sesión) · `/auth/callback` · `/auth/reset-password` · `/about` (contacto con Resend).

Autenticación (SPEC 16): Supabase Auth con confirmación de email, perfil `profiles` (username único, editable en `/perfil`; avatar con la foto de la red social o iniciales) y `scores.user_id` (SPEC 18: `not null`; solo los jugadores con sesión guardan puntuación, el invitado juega pero no guarda; si se borra el usuario, sus puntuaciones se borran en cascada, migración `0013`). `proxy.ts` refresca la sesión y (SPEC 17) redirige `/perfil` a `/login` sin sesión (`PROTECTED_ROUTES`). Env nueva: `SUPABASE_SECRET_KEY` (solo servidor; en `.env.local`, nunca `NEXT_PUBLIC_`) y, desde SPEC 20, `NEXT_PUBLIC_SITE_URL` (origen público sin `/` final; fija el enlace del email de confirmación; obligatoria en producción, en dev `http://localhost:3000`). La IP del jugador para el rate limit se toma de `x-vercel-forwarded-for`/`x-real-ip`/última entrada de `x-forwarded-for`. En el panel de Supabase: "Confirm email" activado, proveedores Google/GitHub y Redirect URLs `http://localhost:3000/auth/callback` y `/auth/reset-password`.

Lista detallada de juegos (desde la BD): `docs/references/implemented-games.md`.

## App Angular (SPEC 24-29)

Migración de Next.js a Angular en seis specs, con las dos apps conviviendo (producción es Angular desde la SPEC 28; Next solo redirige y sirve de rollback hasta la SPEC 29): 24 cimientos y reproductor, 25 resto de pantallas, 26 auth/guardado/contacto, 27 staging en Vercel, 28 cambio de producción con rollback, 29 retirada de Next y tooling. Motivo: formativo (Angular moderno sobre un producto real) y alineación con el stack Angular del equipo.

La SPEC 24 crea `angular/` (Angular 22, SSR, standalone, signals, zoneless) y sirve `/juegos/:id/jugar` con el mismo reproductor que Next (canvas, HUD, skins, pausa, fin y mando táctil MK-II) para los 5 juegos. Reutiliza los motores de `lib/` por el alias `@/lib/*` y el CSS de `app/globals.css`. Un BFF en el Express del SSR lee el catálogo de Supabase: el navegador no habla con la BD. Mientras duran las SPEC 24-29, los cambios en reproductor, mando táctil y HUD exigen paridad en las dos apps.

La SPEC 25 añade el resto de pantallas con el mismo DOM y CSS que Next: home (`/`), biblioteca (`/juegos`), detalle (`/juegos/:id`, con 404 real si el id no existe), salón de la fama (`/salon-de-la-fama`, pestañas ARIA y `?juego=<id>`), about (`/about`, prerenderizada) y login (`/login`), más el nav completo con panel móvil. About y login son solo UI: validan y muestran "Disponible próximamente" sin ninguna petición hasta la SPEC 26; `/perfil` y `/auth/*` siguen dando el 404 de Angular. Las páginas se cargan en diferido (`export default` + `loadComponent`) con `rxResource` sobre dos servicios.

La SPEC 26 conecta la sesión: el BFF Express guarda la sesión de Supabase en cookies `httpOnly` (`@supabase/ssr`) y el navegador solo habla con `/api/*` y las rutas de navegación `/auth/oauth/:provider` y `/auth/callback`. Incluye registro, login por email o usuario, Google/GitHub, recuperación de contraseña, guardado de puntuación (`player_name` lo pone el servidor), `/perfil` (usuario, contraseña, borrar cuenta; 302 a `/login` sin sesión) y contacto con Resend. CSRF por `Origin` = `SITE_URL` + solo JSON. Nuevas variables en `angular/.env` (ver `angular/.env.example`): `SUPABASE_SECRET_KEY`, `SITE_URL`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`. `npm run check:secret-client` cubre también `angular/src/server` y el bundle del navegador.

Endpoints del BFF (solo lectura, clave publicable, sin sesión): `GET /api/games`, `/api/games/:id`, `/api/games/:id/scores?limit=N` (1-12, defecto 10), `/api/scores/recent` (con `ago` calculado en servidor) y `/api/scores/top-today`. Estado de la migración: SPEC 24 y 25 implementadas; siguen la 26 (auth, guardado, contacto), 27, 28 y 29. Deuda conocida: el contraste de color de `app/globals.css` (p. ej. `--ink-faint`) no llega a WCAG AA, igual en Next, y se aborda en una spec de diseño.

```bash
cd angular
npm start                      # dev en http://localhost:4200 (Next puede seguir en :3000)
npm run build                  # build SSR
PORT=4300 node dist/arcade-vault/server/server.mjs   # servir el build
ng test --watch=false          # tests unitarios (Vitest)
ng lint                        # angular-eslint + jsdoc + accesibilidad de plantillas
```

Variables en `angular/.env` (ignorado por git): `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (los mismos valores que `NEXT_PUBLIC_SUPABASE_*`). Para medir el perf de Angular: `PERF_URL=http://localhost:4300 npm run perf` desde la raíz, contra el build de producción (no `ng serve`). SPEC 28: producción = este proyecto Vercel contra Supabase prod, sin `noindex`; `https://arkade-vault-nextjs.vercel.app` redirige con 307 a Angular y Next sigue desplegable para rollback hasta la SPEC 29 (cambio, smoke manual y rollback en `docs/references/deploy/prod-runbook.md`). SPEC 27 (staging retirado): staging público en Vercel (segundo proyecto, Root Directory `angular/`, Supabase dev, `X-Robots-Tag: noindex`); pasos en `docs/references/deploy/staging-angular-runbook.md`; `PERF_URL=<staging> npm run perf` lo mide (`PERF_BYPASS` solo si un staging futuro tuviera protección).

## Código compartido

Cachés de canvas `lib/canvas-cache.ts` (capa estática y sprites con glow, SPEC 14). Contrato de motores `lib/game-engine.ts`, registro `lib/game-registry.ts`, reproductor `components/game-player.tsx` / `game-canvas.tsx` (las opciones `live`, p. ej. skin, van en el HUD; las `restart`, en el overlay de pausa), mando táctil `components/touch-controls.tsx` (aspecto Gamepad MK-II, SPEC 13; configurado por `touchControls` en el registro; emite teclas virtuales, solo con `pointer: coarse`; fijo abajo en móvil vertical), UI de scores (`leaderboard`, `hall-of-fame`), acceso a datos `lib/games*`/`lib/scores*` y clientes `lib/supabase/`. Reutilizar antes de crear código nuevo.

## Tooling de Claude

- Hook `PostToolUse` (plugin `angular`, `format-lint.mjs`): Prettier en cualquier archivo y ESLint `--fix` en `.js`/`.ts` tras cada Write/Edit, con el `eslint.config.js` de la raíz. Las plantillas `.html` se lintan con `npm run lint` (`ng lint`). El proyecto no define hooks propios.
- Producción: Claude solo accede a dev por MCP; prod (Supabase + Vercel, `vercel.json`) se migra a mano con `docs/references/deploy/prod-runbook.md` (script único `prod-setup.sql` en el SQL Editor de prod) y se verifica con `docs/references/deploy/verify-prod.sql`.
- MCP (`.mcp.json`): Supabase. Playwright MCP para validar UI (screenshots en `.playwright-screenshots/`).
- `/telegram-send <mensaje>` (`.claude/skills/telegram-send/`): envía texto a Telegram (Bot API `sendMessage`). Requiere `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` en el bloque `env` de `.claude/settings.local.json` (ignorado por git); reiniciar Claude Code tras definirlas. En rutinas cloud (`/schedule`) ese archivo no existe: definirlas como variables del entorno cloud (claude.ai/code → Environments) y permitir red a `api.telegram.org`. Los subagentes `security-auditor`, `lighthouse-auditor`, `game-jam`, `game-planner` y `game-expander` avisan por Telegram al terminar con el skill precargado (`skills: [telegram-send]`); si falla, lo indican sin reintentar.
- Subagente `game-planner` (`.claude/agents/game-planner.md`): planifica qué juego encaja, con memoria persistente en `.claude/agent-memory/game-planner/` y To-Do en `docs/references/game-suggestions-todo.md`. Usar antes de `/add-game`.
- Subagente `game-expander` (`.claude/agents/game-expander.md`): propone 2-3 ideas de expansión por cada juego ya implementado solicitado (sin ids, todos); nunca propone juegos nuevos ni ideas para juegos no implementados. To-Do persistente en `docs/references/game-expansions-todo.md`; sugiere `/spec` para implementar una idea.
- Subagente `game-jam` (`.claude/agents/game-jam.md`): dado un tema, diseña un juego original y escribe ≥2 specs (motor, plataforma, extra opcional) en `docs/specs/game-jam/<game-id>/`, formato SPEC 07-09. Lee con Read `.claude/skills/add-game/` (`disable-model-invocation`, sin `skills:`) y genera con él el spec core en modo game-jam. Se implementan después con `/spec-impl`.
- Subagente `skin-designer` (`.claude/agents/skin-designer.md`): aplica ≥3 skins (`classic` default, `retro`, `neon`, legibles en modo oscuro) solo al juego que se le indique, siguiendo el patrón de Tetris (SPEC 07). Estado por juego en `docs/references/games-with-themes.md`.
- Subagente `mobile-porter` (`.claude/agents/mobile-porter.md`): porta/revisa un juego para móvil siguiendo la SPEC 12 (`touchControls` en el registro, CSS móvil acotado, verificación táctil 390×844 con Playwright). Estado por juego en `docs/references/games-mobile-status.md`.
- Subagente `game-performance-booster` (`.claude/agents/game-performance-booster.md`): revisa/corrige el performance de un juego (id por parámetro) con el patrón de la SPEC 14 (capa estática y sprites con glow cacheados, ≥58 FPS con CPU ×6 medido con `npm run perf`). Estado por juego en `docs/references/game-performance.md`.
- Subagente `lighthouse-auditor` (`.claude/agents/lighthouse-auditor.md`): audita con Lighthouse (a11y, SEO, buenas prácticas) y traza de rendimiento (LCP, CLS, TTFB) vía Chrome DevTools MCP las pantallas de la app Angular, Next o ambas (paridad Next ↔ Angular), en mobile y desktop. Solo lectura: propone correcciones sin aplicarlas. Requiere el dev server activo. Estado en `docs/references/lighthouse/lighthouse-audit.md`.
- Subagente `security-auditor` (`.claude/agents/security-auditor.md`): audita la seguridad de la BD Supabase (RLS, policies, funciones `SECURITY DEFINER`, advisors, logs de Auth) y de la app (secretos, headers, `proxy.ts`, validación de contraseña) según SPEC 16/17. Solo lectura: propone correcciones sin aplicarlas. Estado en `docs/references/security/security-audit.md`. Regla de uso en `.claude/rules/security-auditor.md` (se carga al tocar migraciones, auth, `proxy.ts`, `next.config.ts`…).

- Context7 (`ctx7`): al generar código con librerías/frameworks/SDK externos, consultar antes la doc actual (`npx ctx7@latest library <nombre> "<consulta>"` → `docs <libraryId> "<consulta>"`). Solo cuando haga falta; no para lógica propia.

- Plugin Angular (instalado; solo para código de `angular/`, SPEC 24+): agente `angular:angular-dev` para implementar/depurar/ejecutar specs Angular y `angular:angular-architect` (solo lectura) para decisiones de arquitectura. Skills por tema: `angular-skills:angular-developer` (sintaxis/APIs), `angular:angular-solid` (diseño previo), `angular:angular-quality-a11y` (antes de plantillas), `angular:angular-security`, `angular:angular-rendering-performance`, `angular:angular-reactivity-state`, `angular:angular-backend-integration`, `angular:angular-workspace`, `angular:angular-architecture`, `angular:angular-modernization-governance` (`angular:angular-i18n` solo si se usa Transloco). La política (tests, a11y WCAG-2.2-AA, docs, i18n, verify) está en el bloque "Convenciones Angular" de `CLAUDE.md`, creado con `angular:angular-project-guidelines`.

## Commands

- `npm run dev` — dev server (Turbopack)
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — ESLint (flat config, `eslint.config.mjs`)
- `npm run check:secret-client` — falla si `createAuthActionClient` (clave secreta) se usa con `.from(`/`.rpc(` en `app/` o `lib/` (SPEC 20)
- `npm run perf` — mide FPS y JS/frame de los 5 juegos × skins con CPU ×1/×6 (Playwright, Chromium con ventana; requiere `npm start` activo en `:4200` o un build servido con `PORT` y `PERF_URL`; `PERF_URL`, `PERF_GAMES=a,b`, `PERF_HEADLESS=1`); sale con código 1 si algún caso con ×6 queda <58 FPS (SPEC 14)
- No test runner configured.

### Probar en el móvil por LAN

Para abrir el dev server desde un móvil en la misma red, escucha en todas las interfaces y permite la IP de tu equipo (sale de `ipconfig`):

```bash
npx ng serve --host 0.0.0.0 --allowed-hosts 192.168.1.50
```

Luego abre `http://192.168.1.50:4200` en el móvil. Para servir el build (`PORT=4300 node dist/arcade-vault/server/server.mjs`) desde otro host, añádelo también a `security.allowedHosts` de `angular.json` y recompila.

## Specs (`docs/specs/`)

| Spec                                           | Contenido                                                                                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `01-mvp-pantallas.md`                          | MVP visual: 5 pantallas con datos mock                                                                                                   |
| `02-homepage.md`                               | Home en `/`, Biblioteca movida a `/juegos`, nav completa                                                                                 |
| `03-about-contacto.md`                         | `/about` + formulario de contacto (Resend, Server Action)                                                                                |
| `04-supabase-cimientos.md`                     | Supabase: clientes, migraciones, tipos generados                                                                                         |
| `05-asteroids.md`                              | Asteroids: primer juego real jugable (motor TS en `lib/asteroids/`)                                                                      |
| `06-leaderboard-y-juegos.md`                   | Tablas `games` y `scores` en Supabase; leaderboard real (solo Asteroids)                                                                 |
| `07-tetris.md`                                 | Tetris (motor TS en `lib/tetris/`) y registro genérico de juegos                                                                         |
| `08-arkanoid.md`                               | Arkanoid (motor TS en `lib/arkanoid/`) con sonido y 5 niveles                                                                            |
| `09-snake.md`                                  | Snake (motor TS en `lib/snake/`) con sprites de frutas y niveles                                                                         |
| `10-hud-skins-integrados.md`                   | Selector de skin (opciones `live`) integrado en el HUD del reproductor                                                                   |
| `11-fin-leaderboard-y-reset.md`                | Botón del menú de fin al Salón de la fama (`?juego=<id>`) y reset del reproductor al salir                                               |
| `12-controles-tactiles.md`                     | Mando táctil bajo el canvas (`touchControls` por juego en el registro) y HUD compacto en móvil                                           |
| `13-gamepad-mk2.md`                            | Aspecto Gamepad MK-II del mando táctil (carcasa neón, cruz con hub, botones A/B), fijo abajo en móvil                                    |
| `14-revision-performance.md`                   | Revisión de performance: ≥58 FPS con CPU ×6 en los 5 juegos (cachés de capa y sprites con glow), `npm run perf`                          |
| `15-colores-por-categoria.md`                  | Un color fijo por categoría (11↔11): migración `0009`, `CATEGORY_COLOR`, acentos CSS y agentes/skills alineados                          |
| `16-autenticacion.md`                          | Supabase Auth: registro con confirmación, login email/usuario, Google/GitHub, reset, `profiles` y `scores.user_id`                       |
| `17-medidas-seguridad.md`                      | Seguridad básica: migración `0012`, contraseña fuerte, reenvío de IP en Auth, headers y `/perfil` protegido en `proxy.ts`                |
| `18-solo-logueados-puntuan.md`                 | Solo con sesión se guarda puntuación: migración `0013`, `user_id not null`, cascade, el invitado juega sin guardar                       |
| `19-perfil-contrasena-y-borrar-cuenta.md`      | Cambiar contraseña (con la actual) y eliminar cuenta desde `/perfil`, sin migración                                                      |
| `20-endurecer-auth-ip-origen-pkce.md`          | Endurece auth: IP de cabecera fiable, origen fijo con `NEXT_PUBLIC_SITE_URL`, PKCE por código, control de clave secreta                  |
| `21-color-categoria-en-ui.md`                  | Color de categoría en la UI: etiquetas, hover de tarjeta, JUGAR AHORA, actividad y chips del filtro (`--accent`); sin migración          |
| `22-datos-a-neon.md`                           | Borrador: datos a Neon (se reescribe para Angular tras la SPEC 29)                                                                       |
| `23-auth-a-neon-auth.md`                       | Borrador: auth a Neon Auth (se reescribe para Angular tras la SPEC 29)                                                                   |
| `24-angular-cimientos-y-reproductor.md`        | App Angular SSR en `angular/` con el reproductor de juegos (reutiliza `lib/`); primera de las SPEC 24-29                                 |
| `25-angular-resto-de-pantallas.md`             | Angular: home, biblioteca, detalle, salón de la fama, about y login (solo UI), nav completo y BFF con 5 endpoints                        |
| `26-angular-auth-guardado-y-contacto.md`       | Angular: sesión en el BFF (cookies httpOnly), login/registro/OAuth/recuperación, guardado de puntuación, `/perfil` y contacto con Resend |
| `27-angular-staging-vercel.md`                 | Angular en Vercel como staging público (`noindex`, Supabase dev): `angular/vercel.json`, runbook, `PERF_BYPASS` y auditorías contra la URL |
| `28-angular-cambio-produccion.md`              | Angular pasa a producción (Supabase prod, sin `noindex`), la URL de Next redirige (307) y rollback documentado en `docs/references/deploy/prod-runbook.md` |
| `game-jam/frogger/01-frogger-core.md`          | Frogger: motor TS en `lib/frogger/` (carretera, río, casas, vidas, tiempo)                                                               |
| `game-jam/frogger/02-frogger-platform.md`      | Frogger en la plataforma: registro, migración `0008`, portada, pausa (botón + `P`/`Esc`) y guardado                                      |
| `game-jam/frogger/03-frogger-hazards-audio.md` | Frogger: peligros extra y audio (pendiente de implementar)                                                                               |

### Buenas prácticas

- Una spec por cambio, numerada `NN-nombre.md`, en `docs/specs/`.
- Cabecera fija: **Estado**, **Depende de**, **Fecha**, **Objetivo**.
- Secciones: Por qué existe, Alcance (dentro / fuera), Plan de implementación, Criterios de aceptación, Decisiones, Riesgos.
- Cada paso del plan: título en negrita + lista `Acciones` + lista `Verificaciones` (≥1 item cada una, verificaciones observables). Formato en `.claude/rules/spec-plan-format.md` (la skill `/spec` externa no se modifica).
- Alcance pequeño; lo demás va explícito en "Fuera de alcance" para specs futuras.
- Crear con `/spec`, implementar con `/spec-impl`, un commit por paso (`NN-nombre: Paso N`).
- Marcar **Estado: Implementado** al terminar; actualizar la spec si cambian decisiones.
