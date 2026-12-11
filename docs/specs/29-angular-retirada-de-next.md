# SPEC 29 — Angular: retirada de Next y Angular a la raíz

> **Estado:** Implementado
>
> **Depende de:** SPEC 24 (cimientos y reproductor Angular), SPEC 25 (resto de pantallas), SPEC 26 (auth, guardado y contacto), SPEC 27 (staging en Vercel), SPEC 28 (cambio de producción con rollback)
> **Fecha:** 2026-12-09
> **Objetivo:** Retirar la app Next del repo y de Vercel (su URL queda como redirect 308) y dejar Angular en la raíz como única app, con tooling, agentes y docs adaptados.

---

## Por qué existe esta spec

Sexta y última de las specs de migración (24-29). Desde la SPEC 28 producción ya es Angular y la URL de Next redirige con 307. Next sigue en el repo solo como rollback. Esta spec cierra el periodo de gracia: **a partir de aquí no hay vuelta atrás a Next** (queda en el historial de git).

**Precondición:** la SPEC 28 debe estar en `Implementado` (hoy sigue en `Aprobado`: faltan la medición en prod y los docs). El usuario confirma por escrito que renuncia al rollback antes de empezar.

**Fin de la congelación de la UI** de la SPEC 24: al cerrar esta spec, el reproductor, el mando y el HUD solo existen en Angular y los agentes dejan de exigir paridad.

Estado final: un solo proyecto Angular en la raíz, sin Next ni React, con un único `package.json`, `tsconfig`, `eslint.config.js` y `.prettierrc`.

---

## Alcance

**Dentro:**

- **Precondición:** SPEC 28 en `Implementado` y confirmación escrita del usuario de que renuncia al rollback.
- **Proyecto Vercel de Next** (`arkade-vault-nextjs.vercel.app`):
  - `vercel.json` de la raíz pasa a `permanent: true` (308). Va en un PR propio a `master`, porque ese proyecto solo construye `master`.
  - Después, el usuario (manual) desconecta Git del proyecto Next y borra sus variables secretas (`SUPABASE_SECRET_KEY`, `RESEND_API_KEY`). El proyecto no se borra: la URL vieja sigue redirigiendo.
- **Código que se borra:**
  - `app/`, `components/`, `demos/`, `proxy.ts`, `next.config.ts`, `next-env.d.ts`, `eslint.config.mjs`, el `tsconfig.json` y `tsconfig.tsbuildinfo` de Next, `.env.template`, `AGENTS.md` (solo contiene bloques de Next; se quita también el `@AGENTS.md` de `CLAUDE.md`).
  - Archivos de `lib/` que solo usa Next: `auth.tsx`, `games.server.ts`, `scores.server.ts`, `supabase/client.ts`, `supabase/server.ts`, `supabase/admin.ts`. Antes de borrar cada uno se comprueba con `git grep` que `angular/` no lo importa.
  - Dependencias de la raíz: `next`, `react`, `react-dom`, `eslint-config-next`, `@tailwindcss/turbopack`, `@types/react*`, `@supabase/ssr`, `@supabase/supabase-js`, `resend` (Angular tiene las suyas).
- **Angular y `lib/` a la raíz** (con `git mv`, para conservar el historial):
  - `angular/{src,api,public,scripts,angular.json,tsconfig*.json,eslint.config.js,.postcssrc.json,.editorconfig,.env.example,vercel.json}` → raíz.
  - `lib/` → `src/lib/`. El alias `@/lib/*` pasa de `../lib/*` a `./src/lib/*`; ningún import cambia.
  - `app/globals.css` → `src/globals.css` (ajuste del `@import` de `styles.css` y de `@source`).
  - Un único `package.json` y `package-lock.json`: los de Angular, más `playwright` (para `npm run perf`) y los scripts `perf` y `check:secret-client`.
  - Se borran `scripts/copy-public.mjs` y los `prestart`/`prebuild` (`public/` ya está dentro del workspace). `scripts/remove-browser-csr-shell.mjs` se mantiene.
  - `vercel.json`: `installCommand` pasa a `npm ci`; `buildCommand`, `outputDirectory`, `rewrites`, `functions` y `headers` no cambian. Se mantiene el nombre del proyecto `arcade-vault-angular` (no se tocan `dist/arcade-vault-angular` ni `api/index.mjs`).
  - `.gitignore` unificado: `/.angular/`, `/dist/`, `/coverage/`, `/node_modules/`; fuera las entradas de `.next`, `next-env.d.ts` y `/angular/*`. `.env*` sigue ignorado salvo `.env.example`.
  - `angular.json`: `coverage.exclude` con `src/lib/**`, para que el umbral del 80 % mida solo código Angular (los motores no tienen tests; la lógica de `lib/` ya compartida no se re-testea).
  - Si angular-eslint o el `tsconfig` estricto dan errores en `src/lib/`, se resuelve con un override de ESLint para `src/lib/**` y con los flags ya relajados; no se reescriben motores.
- **Prettier:** un solo `.prettierrc` con la config de Angular (comillas simples, `printWidth` 100, parser `angular` en `.html`) más `prettier-plugin-tailwindcss` (`tailwindStylesheet: ./src/globals.css`). El reformateo de `src/lib/` (`prettier --write`) va en un commit propio, solo de formato.
- **Scripts:**
  - `scripts/perf.mjs`: `BASE` por defecto `http://localhost:4200`.
  - `scripts/check-secret-client.mjs`: se quita la parte de `app/` y `lib/` de Next; queda `src/server` (`authClient`/`adminClient`) y que `SUPABASE_SECRET_KEY`/`RESEND_API_KEY` no estén en `dist/arcade-vault-angular/browser`.
  - `ALLOWED_DEV_ORIGINS` desaparece: el acceso desde la LAN se documenta con `ng serve --host` y `security.allowedHosts` de `angular.json`.
- **Hooks y plugins:**
  - Comprobar primero que el `format-lint` del plugin `angular` (Prettier + ESLint) lintea `.html` con angular-eslint y que `check-specs.mjs` (`Stop`/`SubagentStop`) funciona con `root` = raíz.
  - Si pasa: borrar `.claude/hooks/format-lint.mjs` y el bloque `hooks` de `.claude/settings.json`. Si no: mantener el del proyecto reducido a lintar `.html`.
  - `enabledPlugins`: se mantienen `angular` y `angular-skills`; se revisa `security-guidance` (conservar si aporta en Angular).
- **Agentes, skills y reglas** (adaptar, no borrar a ciegas): `skin-designer`, `mobile-porter`, `game-performance-booster`, `/add-game` (`SKILL.md`, `template.md`, `checklist.md`), `/spec-impl-game` y `game-jam` pasan a las rutas `src/lib/`, `src/lib/game-registry.ts` y `src/app/play/components/`. `security-auditor` y `.claude/rules/security-auditor.md` se reescriben para Angular + BFF Express (`src/server/**`, cabeceras en `vercel.json` y `src/server.ts`, cookies, `check:secret-client`), con `paths:` nuevos. `lighthouse-auditor` pasa a solo Angular (sin `next` ni `ambas`). `game-planner`, `game-expander` y `telegram-send` no cambian.
- **Proyecto Vercel de Angular** (manual, usuario): _Production Branch_ = rama de la spec (como en las SPEC 27/28) y _Root Directory_ de `angular/` a `.`; redeploy y verificación; tras el merge, _Production Branch_ → `master`.
- **Supabase prod** (manual, usuario): quitar las Redirect URLs de Next (`/auth/callback` y `/auth/reset-password` de `arkade-vault-nextjs`); quedan solo las de Angular.
- **Docs:**
  - Reescribir `CLAUDE.md`: fuera Stack, Rutas y Arquitectura de Next; el bloque Angular y "Convenciones Angular" pasan a ser la política principal; `verify` sin `cd angular`; rutas de `src/`.
  - Reescribir `README.md`.
  - `references/implemented-games.md` (rutas nuevas) y `references/deploy/prod-runbook.md` (Next retirado, 308, sin rollback, _Root Directory_ `.`).
- **Specs:** línea `> **Histórica:** describe la app Next, retirada en la SPEC 29.` en la cabecera de las specs 01-21 y de `specs/game-jam/frogger/*`. Las 22/23 (Neon) y 24-28 no se tocan.

**Fuera (specs futuras):**

- Reescribir las SPEC 22/23 (Neon) para Angular.
- Partir `globals.css` en estilos por componente.
- Deuda de contraste y `h1` de la SPEC 25.
- CSP/HSTS y límite de contacto/login.
- Dominio propio, nuevo staging o previews por rama.
- Tests unitarios de `src/lib/` (motores).
- Renombrar el proyecto `arcade-vault-angular` o borrar el proyecto Vercel de Next.
- Cambios de UI en reproductor, mando o HUD.

---

## Modelo de datos

Sin datos nuevos ni migraciones. Solo cambian rutas:

| Antes                 | Después           |
| --------------------- | ----------------- |
| `angular/src`         | `src`             |
| `lib`                 | `src/lib`         |
| `app/globals.css`     | `src/globals.css` |
| `angular/api`         | `api`             |
| `angular/vercel.json` | `vercel.json`     |
| `angular/.env`        | `.env`            |

Comandos desde la raíz: `npm start` (`:4200`), `npm run build`, `ng test --watch=false`, `ng lint`, `npm run perf`, `npm run check:secret-client`. Las variables de entorno no cambian.

---

## Diseño de clases

Sin piezas nuevas: componentes, servicios, guards y sus `.spec.ts` solo se mueven de carpeta.

## Plan de tests

No hay `.spec.ts` nuevos. `ng test --watch=false` debe seguir en verde tras cada movimiento y la cobertura ≥80 % con `src/lib/**` excluido.

## Accesibilidad

Sin cambios de UI. Criterio: las pantallas se ven y se comportan igual (screenshot antes/después en `:4200`; mismo nivel WCAG-2.2-AA que la SPEC 25).

---

## Plan de implementación

1. **Precondición y 308 en Next.**
   - **Acciones:**
     - Comprobar que la SPEC 28 está en `Implementado` y que el usuario confirma por escrito la renuncia al rollback.
     - Cambiar `permanent` a `true` en `vercel.json` de la raíz, en un PR propio a `master`.
     - El usuario desconecta Git del proyecto Next y borra sus variables secretas.
   - **Verificaciones:**
     - `curl -sI "https://arkade-vault-nextjs.vercel.app/juegos/snake?x=1"` → 308 con `Location: https://arkade-vault-eight.vercel.app/juegos/snake?x=1`.
     - El usuario confirma Git desconectado y variables secretas borradas.

2. **Borrar Next (Angular aún en `angular/`).**
   - **Acciones:**
     - `git mv app/globals.css angular/src/globals.css` y ajustar `angular/src/styles.css`.
     - Borrar el código de Next, los archivos de `lib/` que solo usa Next, `demos/`, `AGENTS.md` y las dependencias de Next; `package.json` de la raíz reducido a `perf`, `check:secret-client` y `playwright`.
   - **Verificaciones:**
     - `cd angular && ng build && ng test --watch=false && ng lint` OK.
     - `git grep -nE "from ['\"](next|react)|next/|NEXT_PUBLIC" -- ':!specs' ':!references'` sin resultados.

3. **Angular y `lib/` a la raíz.**
   - **Acciones:**
     - `git mv` según la tabla del modelo de datos.
     - Unificar `package.json`, lock y `.gitignore`; alias `@/lib/*` → `./src/lib/*`; borrar `copy-public` y los `pre*`; `coverage.exclude` con `src/lib/**`; `installCommand: npm ci`.
     - Override de ESLint para `src/lib/**` solo si hace falta.
     - Comprobar el hook del plugin `angular`; borrar el hook del proyecto y su bloque en `settings.json`, o reducirlo a lintar `.html`.
   - **Verificaciones:**
     - En la raíz, `ng build && ng test --watch=false && ng lint` OK, cobertura ≥80 %.
     - `npm start` sirve `:4200`; `/games/snake/fruits.png` → 200; `/ruta-inexistente` → 404 real.
     - `git log --follow src/lib/game-registry.ts` muestra el historial anterior al movimiento.
     - No existe la carpeta `angular/`.
     - Un `Write` de prueba de un `.ts` dispara un único hook.

4. **Prettier unificado.**
   - **Acciones:**
     - Un solo `.prettierrc` (estilo Angular + plugin Tailwind).
     - `prettier --write src/lib` en un commit propio, solo de formato.
   - **Verificaciones:**
     - `npx prettier --check src` sin diferencias.
     - `ng build && ng test --watch=false && ng lint` OK.

5. **Scripts.**
   - **Acciones:**
     - `scripts/perf.mjs` con `:4200` por defecto.
     - `scripts/check-secret-client.mjs` solo con `src/server` y `dist/arcade-vault-angular/browser`.
     - Documentar el acceso desde la LAN (`--host` y `allowedHosts`).
   - **Verificaciones:**
     - `npm run build && npm run check:secret-client` OK.
     - `PERF_URL=<build servido con PORT> npm run perf` sale con código 0 (≥58 FPS con CPU ×6).

6. **Agentes, skills y reglas.**
   - **Acciones:**
     - Adaptar los agentes y skills de la lista del alcance; reescribir `security-auditor` y su regla.
   - **Verificaciones:**
     - `git grep -nE "components/|app/juegos|proxy\.ts|next\.config|(^|[^/])lib/" -- .claude` sin rutas de Next (solo `src/lib/`, `src/app/`).
     - Cada entrada `paths:` de `.claude/rules/security-auditor.md` coincide con archivos que existen.

7. **Despliegue de Angular desde la raíz** (el usuario cambia Vercel; Claude solo lee).
   - **Acciones:**
     - _Production Branch_ = rama de la spec y _Root Directory_ `.`; redeploy.
   - **Verificaciones:**
     - `curl <ANGULAR_URL>/api/games/snake` coincide con la respuesta anterior al cambio.
     - `curl -sI` con las tres cabeceras de seguridad y sin `x-powered-by`; `/perfil` sin sesión → 302 a `/login`.
     - Playwright como invitado: 6 pantallas cargan y los 5 juegos se juegan; el navegador solo llama a `/api/*` y `/auth/*`.
     - El usuario hace un smoke de login y de guardado de una puntuación.

8. **Docs, specs históricas y cierre.**
   - **Acciones:**
     - Reescribir `CLAUDE.md` y `README.md`; actualizar `references/implemented-games.md` y `references/deploy/prod-runbook.md`.
     - Añadir la línea "Histórica" a las specs 01-21 y `game-jam/frogger`.
     - Estado → Implementado.
     - Tras el merge a `master`: _Production Branch_ → `master` y quitar las Redirect URLs de Next en Supabase prod (usuario).
   - **Verificaciones:**
     - `git grep -ilE "next\.js|next/|NEXT_PUBLIC|\.next/|netlify" -- . ':!specs' ':!references/started-games'` sin resultados.
     - `grep -L "Histórica" specs/0*.md specs/1*.md specs/2[01]-*.md` sin salida.
     - El despliegue de `master` termina OK y la URL de prod responde 200.
     - `CLAUDE.md` y `README.md` mencionan la SPEC 29 y están sincronizados.

Un commit por paso (`29-angular-retirada-de-next: Paso N`).

---

## Criterios de aceptación

- [x] La SPEC 28 estaba `Implementada` y el usuario confirmó la renuncia al rollback antes del Paso 2.
- [x] No existen `angular/`, `app/`, `components/`, `proxy.ts`, `next.config.ts` ni dependencias de Next o React; hay un solo `package.json`.
- [x] `ng build && ng test --watch=false && ng lint` OK desde la raíz (`verify`), con cobertura ≥80 % y `src/lib/**` excluido.
- [x] Los motores están en `src/lib/` con el historial conservado (`git log --follow`) y sin duplicados.
- [x] Un `Write` de `.ts`/`.html` dispara un único hook (el del plugin).
- [x] `npm run perf` sale con código 0 y `npm run check:secret-client` pasa.
- [x] `https://arkade-vault-nextjs.vercel.app/<ruta>?<query>` responde 308 a la misma ruta y query en Angular, y su proyecto Vercel ya no construye.
- [x] El proyecto Vercel de Angular despliega desde `master` con _Root Directory_ `.`; 6 pantallas, 5 juegos, login y guardado funcionan en prod.
- [x] Supabase prod solo tiene las Redirect URLs de Angular.
- [x] Agentes, skills y reglas sin rutas de Next; `security-auditor` cubre Angular + BFF.
- [x] Specs 01-21 y `game-jam/frogger` marcadas como históricas.
- [x] `CLAUDE.md`, `README.md`, `implemented-games.md` y `prod-runbook.md` actualizados, sin Next ni Netlify.
- [x] Claude no escribió en prod (solo lectura).

---

## Decisiones

- **Sí:** exigir la SPEC 28 `Implementado` antes de empezar. Razón: esta spec renuncia al rollback; antes debe estar medida y cerrada la producción.
- **Sí:** 308 permanente en la URL de Next y desconectar Git del proyecto, sin borrarlo. Razón: ya no hay rollback (el 308 cacheado deja de ser problema) y los enlaces viejos siguen funcionando; si el proyecto siguiera conectado, intentaría construir la raíz Angular.
- **Sí:** el 308 y la desconexión van antes de mover nada (Paso 1). Razón: evita que el proyecto Next construya un repo ya reorganizado.
- **Sí:** `lib/` → `src/lib/` (no se queda en la raíz). Razón: todo el código dentro de `src/`, como un proyecto Angular estándar; el alias `@/lib/*` evita tocar imports.
- **Sí:** excluir `src/lib/**` de la cobertura. Razón: los motores no tienen tests y la política no re-testea lo compartido; así el 80 % mide solo código Angular.
- **Sí:** `git mv` para todo el movimiento. Razón: conserva `git log --follow` y el blame.
- **Sí:** conservar el nombre de proyecto `arcade-vault-angular`. Razón: evita tocar `dist/`, `api/index.mjs` y `vercel.json`; renombrar es cosmético.
- **Sí:** `.prettierrc` con estilo Angular + plugin Tailwind, y reformateo de `src/lib/` en commit propio. Razón: un solo estilo; el commit aislado no mezcla formato con movimiento.
- **Sí:** el hook del plugin `angular` sustituye al del proyecto, previa comprobación de `.html`. Razón: evita doble escritura y mantiene un único hook.
- **Sí:** _Production Branch_ = rama de la spec para cambiar el _Root Directory_. Razón: igual que en las SPEC 27/28, verifica en prod antes del merge sin romper el despliegue actual.
- **Sí:** quitar las Redirect URLs de Next en Supabase prod. Razón: sin rollback ya no hacen falta y reducen superficie.
- **Sí:** borrar `AGENTS.md` y `demos/Demo.tsx`. Razón: solo contienen instrucciones de Next o un ejemplo React.
- **Sí:** marcar las specs 01-21 y `game-jam/frogger` con una línea "Histórica" en la cabecera. Razón: describen una app que ya no existe; el historial se conserva.
- **No:** reescribir motores para satisfacer angular-eslint. Razón: el alcance es mover, no refactorizar; se usa override.
- **No:** reescribir las SPEC 22/23 (Neon) aquí. Razón: spec propia, después de esta.
- **No:** borrar el proyecto Vercel de Next. Razón: se perderían los enlaces antiguos; con el 308 basta.

---

## Riesgos

| Riesgo                                                                | Mitigación                                                                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| El proyecto Next intenta construir la raíz Angular tras el movimiento | 308 en `master` y Git desconectado en el Paso 1, antes de mover nada                                                  |
| _Root Directory_ mal puesto rompe producción                          | _Production Branch_ = rama; el despliegue anterior sigue activo hasta el merge; Instant Rollback del proyecto Angular |
| La cobertura cae por incluir `src/lib/`                               | `coverage.exclude` con `src/lib/**`                                                                                   |
| angular-eslint o el `tsconfig` estricto fallan en `src/lib/`          | Override de ESLint y flags ya relajados; no se tocan los motores                                                      |
| El hook del plugin no lintea `.html`                                  | Comprobación previa en el Paso 3; se mantiene un hook reducido                                                        |
| El reformateo masivo oculta cambios reales                            | Commit propio solo de formato (Paso 4)                                                                                |
| Rutas de Next olvidadas en agentes, skills o docs                     | `git grep` en las verificaciones de los Pasos 6 y 8                                                                   |
| Un archivo de `lib/` borrado lo usa Angular                           | `git grep` antes de borrar y `ng build` en el Paso 2                                                                  |
| Sin rollback a Next                                                   | Renuncia explícita del usuario (Paso 1); Next sigue en el historial de git                                            |
| Quitar Redirect URLs de Next rompe enlaces de email antiguos          | Aceptado: los emails ya usan el Site URL de Angular desde la SPEC 28                                                  |

---

## Qué **no** entra en esta spec

- Reescribir las SPEC 22/23 (Neon).
- Partir `globals.css`, deuda de contraste a11y, CSP/HSTS y límites de contacto/login.
- Dominio propio, nuevo staging, previews y renombrado del proyecto Vercel.
- Tests unitarios de `src/lib/`.
- Cambios de UI en reproductor, mando o HUD.

Cada uno, si llega, va en su propia spec.
