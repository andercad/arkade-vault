# SPEC 28 — Angular: cambio de producción con rollback

> **Estado:** Implementado
>
> **Depende de:** SPEC 24 (cimientos y reproductor Angular), SPEC 25 (resto de pantallas), SPEC 26 (auth, guardado y contacto), SPEC 27 (staging en Vercel), SPEC 17 (medidas de seguridad), SPEC 20 (endurecer auth: IP y origen)
> **Fecha:** 2026-11-27
> **Objetivo:** Poner en producción la app Angular del proyecto Vercel actual contra Supabase prod, redirigir la URL de Next a ella y dejar Next desplegable para rollback hasta la SPEC 29.

---

## Por qué existe esta spec

Quinta de las seis specs de migración (24-29). La SPEC 27 validó Angular en Vercel contra Supabase dev: funcional, ≥58 FPS con CPU ×6, Lighthouse y seguridad sin regresiones. Falta que los usuarios reales (Supabase prod) pasen a usarlo.

**Cómo se hace el cambio.** No hay tercer proyecto ni dominio propio. El proyecto Vercel de Angular (`https://arkade-vault-eight.vercel.app`, ya público) deja de ser staging y pasa a producción: sus variables de entorno cambian a los valores de Supabase prod. La URL de Next (`https://arkade-vault-nextjs.vercel.app`) redirige a Angular. El proyecto Vercel de Next no se borra ni se toca salvo ese redirect, para poder volver atrás hasta que empiece la SPEC 29.

**Claude solo lee en prod.** Igual que con Next, el acceso de Claude a prod es de solo lectura (rol `claude_reader`, SPEC 17 y `prod-runbook.md`); los controles son los mismos, solo cambia la tecnología. Las pruebas que escriben en prod (registro, guardado de puntuación, perfil, contacto, borrar cuenta) las hace el usuario con una checklist del runbook.

**Criterio de rollback:** fallo funcional en prod, algún caso <58 FPS con CPU ×6, o error de auth/guardado que no se corrija en el día. El rollback se ejecuta con el runbook, sin rebuild.

Se mantiene la **congelación de la UI** de la SPEC 24: esta spec no toca reproductor, mando ni HUD.

---

## Alcance

**Dentro:**

- **`angular/vercel.json`:** quitar `X-Robots-Tag: noindex, nofollow` (producción indexable). Se mantienen `X-Content-Type-Options`, `X-Frame-Options: DENY` y `Referrer-Policy`.
- **`vercel.json` de la raíz (proyecto Next):** añadir `redirects` de `/:path*` a `https://arkade-vault-eight.vercel.app/:path*` con `permanent: false` (307), que conserva ruta y query. El `ignoreCommand` actual (solo se construye `master`) no cambia. El redirect solo afecta al proyecto Next; el de Angular usa `angular/vercel.json`.
- **Variables del proyecto Vercel de Angular** (manual, usuario; solo Production), con los valores de prod: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (_sensitive_), `RESEND_API_KEY` (_sensitive_), `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (los mismos que usa Next en prod). `SITE_URL` y `NG_ALLOWED_HOSTS` no cambian (la URL es la misma).
- **Supabase prod** (manual, usuario) → Authentication → URL Configuration:
  - **Site URL:** la URL de Angular.
  - **Redirect URLs:** añadir `<ANGULAR_URL>/auth/callback` y `<ANGULAR_URL>/auth/reset-password`; las de Next se mantienen hasta la SPEC 29 para que el rollback no exija tocar Supabase.
  - Google y GitHub no requieren cambios (su callback es el de Supabase).
  - Sin esquema nuevo. Corrección en el Paso 3: `verify-prod.sql` mostró prod en 0012 (`scores insert anónimo`, sin `sync_scores_player_name`), no en 0014; el usuario pega a mano las migraciones existentes `0013` y `0014` antes del merge. Se comprueba con `references/deploy/verify-prod.sql` contra la línea base.
- **Orden del cambio:**
  1. _Production Branch_ del proyecto Angular = rama de la spec (como en la SPEC 27).
  2. Variables Production → valores de prod y redeploy.
  3. Verificación de solo lectura (Claude) y smoke manual de escrituras (usuario).
  4. Merge a `master`: el despliegue de Next con el redirect entra en vigor.
  5. _Production Branch_ del proyecto Angular → `master`.
- **Rollback** (en el runbook):
  - Proyecto Next: Instant Rollback al último despliegue sin redirect, o `git revert` del commit del redirect y redeploy.
  - Supabase prod: Site URL de vuelta a la URL de Next (las Redirect URLs de ambas siguen).
  - Angular puede seguir sirviendo contra prod sin afectar al rollback; si el fallo es suyo, se pausa el redirect y se deja Next como única web.
- **Runbook `references/deploy/prod-runbook.md`:** reescribir la cabecera y el apartado de despliegue (Netlify → Vercel; el proyecto de Next y el de Angular), añadir "Cambio a Angular" (orden, variables, Supabase, tabla de smoke manual) y "Rollback". Mantener intactos los apartados de BD, Auth, línea base y acceso de solo lectura. `references/deploy/staging-angular-runbook.md` se marca como histórico (staging retirado).
- **Checklist de smoke manual del usuario** (en el runbook): crear cuenta y recibir el email de confirmación, login por email y por usuario, Google, GitHub, recuperar contraseña, guardar una puntuación con sesión, `/perfil` (cambiar usuario y contraseña), enviar el contacto y, al final, borrar la cuenta de prueba desde `/perfil` (cascada en `profiles` y `scores`).
- **Medición:** `npm run perf`, `lighthouse-auditor` y `security-auditor` contra la URL de prod (solo lectura).
- **Docs:** `CLAUDE.md` y `README.md` (producción = Angular, staging retirado, la URL de Next redirige, gracia hasta la SPEC 29).

**Fuera (specs futuras):**

- Retirar Next, mover `lib/` y `angular/` a la raíz y adaptar tooling, agentes y docs (SPEC 29).
- Redirect permanente (308) de la URL de Next: se pone en la SPEC 29, cuando ya no haya rollback.
- Dominio propio, nuevo staging o previews por rama.
- `robots.txt` y sitemap.
- CSP/HSTS y límite de envíos de contacto/login (ya anotado en la SPEC 26).
- Migraciones o cambios de esquema en Supabase prod.
- Cambios de UI en reproductor, mando o HUD (congelación de la SPEC 24).

---

## Modelo de datos

Sin datos nuevos ni migraciones. Solo variables de entorno del proyecto Vercel de Angular, todas de servidor:

| Variable                   | Valor en producción                           |
| -------------------------- | --------------------------------------------- |
| `SUPABASE_URL`             | proyecto Supabase **prod**                    |
| `SUPABASE_PUBLISHABLE_KEY` | clave publicable de prod                      |
| `SUPABASE_SECRET_KEY`      | clave secreta de prod (_sensitive_)           |
| `SITE_URL`                 | URL pública de Angular, sin `/` final (igual) |
| `NG_ALLOWED_HOSTS`         | host de Angular (igual)                       |
| `RESEND_API_KEY`           | clave de Resend de prod (_sensitive_)         |
| `CONTACT_TO_EMAIL`         | como en Next prod                             |
| `CONTACT_FROM_EMAIL`       | como en Next prod (dominio verificado)        |

---

## Diseño de clases

Sin piezas Angular nuevas: los cambios son de configuración (`angular/vercel.json`, `vercel.json`), runbook y docs.

## Plan de tests

Sin componentes, servicios, guards, pipes ni directivas nuevos: no hay `.spec.ts` nuevos. `ng test --watch=false` debe seguir en verde.

---

## Plan de implementación

1. **Configuración de despliegue en el repo.**
   - **Acciones:**
     - Quitar `X-Robots-Tag` de `angular/vercel.json`.
     - Añadir `redirects` (307, `/:path*` → URL de Angular) a `vercel.json` de la raíz.
   - **Verificaciones:**
     - `cd angular && ng build && ng test --watch=false && ng lint` sin errores.
     - En la raíz `npm run lint && npm run build` y `npm run check:secret-client` OK.
     - `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8'))"` y lo mismo con `angular/vercel.json` sin error; `grep -i robots angular/vercel.json` sin resultados.

2. **Runbook de producción.**
   - **Acciones:**
     - Reescribir `references/deploy/prod-runbook.md`: Netlify → Vercel, sección "Cambio a Angular" (orden, variables, Supabase, tabla de smoke manual) y sección "Rollback".
     - Marcar `references/deploy/staging-angular-runbook.md` como histórico.
   - **Verificaciones:**
     - `grep -i netlify references/deploy/prod-runbook.md` sin resultados.
     - `grep -iE "eyJ|sb_secret|re_[A-Za-z0-9]{10,}" references/deploy/*.md` sin resultados (sin claves ni tokens).
     - El runbook cubre todas las variables de `angular/.env.example` y la tabla de "Modelo de datos", el orden del cambio, el smoke manual y el rollback.

3. **Cambio de Angular a Supabase prod.** El usuario sigue el runbook; Claude verifica solo lectura.
   - **Acciones:**
     - Poner _Production Branch_ = rama de la spec, variables de prod y redeploy.
     - Cambiar Site URL y Redirect URLs de Supabase prod.
     - Verificaciones de solo lectura con `curl` y Playwright como invitado; el usuario hace el smoke de escrituras.
   - **Verificaciones:**
     - `curl <ANGULAR_URL>/api/games/snake` devuelve `best` y `plays` iguales a los de `/juegos/snake` en Next prod.
     - `curl -sI` sin `x-robots-tag` y con las tres cabeceras de seguridad en HTML, `/api/games` y `/games/snake/fruits.png`; sin `x-powered-by`.
     - `/ruta-inexistente` → 404 real; `/perfil` sin sesión → 302 a `/login`.
     - Playwright como invitado: 6 pantallas cargan, los 5 juegos se juegan; el navegador solo llama a `/api/*` y `/auth/*` (nunca a `supabase.co`); `SUPABASE_SECRET_KEY` y `RESEND_API_KEY` no aparecen en el JS servido.
     - El usuario marca completa la checklist de smoke manual; `verify-prod.sql` coincide con la línea base.

4. **Merge, redirect y medición.**
   - **Acciones:**
     - Merge a `master`; _Production Branch_ del proyecto Angular → `master`.
     - Ejecutar `perf`, `lighthouse-auditor` y `security-auditor` contra la URL de prod.
   - **Verificaciones:**
     - `curl -sI "https://arkade-vault-nextjs.vercel.app/juegos/snake?x=1"` → 307 con `Location: https://arkade-vault-eight.vercel.app/juegos/snake?x=1`.
     - El despliegue de `master` del proyecto Angular termina OK y la URL de prod responde 200.
     - `PERF_URL=<ANGULAR_URL> npm run perf` sale con código 0 (≥58 FPS con CPU ×6).
     - `references/lighthouse/lighthouse-audit.md` registra la medición de prod (accesibilidad, SEO y buenas prácticas no peores que la SPEC 27; SEO sin `noindex`).
     - `references/security/security-audit.md` sin hallazgos nuevos de severidad alta, o corregidos dentro del alcance.

5. **Docs y cierre.**
   - **Acciones:**
     - Actualizar `CLAUDE.md` y `README.md` (producción = Angular, staging retirado, redirect de Next, rollback, gracia hasta la SPEC 29).
     - Estado → Implementado.
   - **Verificaciones:**
     - Ambos docs mencionan la SPEC 28 y `references/deploy/prod-runbook.md`, y están sincronizados.
     - Todos los criterios de aceptación marcados.
     - El runbook describe el rollback de extremo a extremo (se ensaya en papel; solo se ejecuta ante una incidencia).

Un commit por paso (`28-angular-cambio-produccion: Paso N`).

---

## Criterios de aceptación

- [x] `angular/vercel.json` no contiene `X-Robots-Tag` y mantiene las tres cabeceras de seguridad.
- [x] El proyecto Vercel de Angular sirve con SSR contra Supabase prod, desplegado desde `master`; no existe un tercer proyecto.
- [x] La respuesta de `GET /api/games/snake` en Angular coincide en `best` y `plays` con Next prod.
- [x] Smoke manual de escrituras completado por el usuario (registro, login email/usuario/Google/GitHub, recuperación, guardado, perfil, contacto, borrar cuenta de prueba).
- [x] Cabeceras de seguridad en HTML, `/api/*` y estáticos; sin `x-powered-by`; ruta desconocida → 404; `/perfil` sin sesión → 302 a `/login`.
- [x] El navegador no llama a Supabase y ningún secreto aparece en el JS servido.
- [x] La URL de Next responde 307 a la misma ruta y query en Angular.
- [x] Supabase prod: Site URL = Angular y Redirect URLs de Angular y de Next presentes; `verify-prod.sql` coincide con la línea base.
- [x] `npm run perf` contra prod ≥58 FPS con CPU ×6 en todos los casos (código 0).
- [x] Lighthouse de prod no es peor que el de la SPEC 27 y `security-auditor` sin hallazgos nuevos de severidad alta (o corregidos).
- [x] Claude no escribió en prod (solo `SELECT` con el rol de solo lectura).
- [x] El runbook incluye el rollback completo, sin claves ni tokens; `CLAUDE.md` y `README.md` actualizados y sincronizados.
- [x] `cd angular && ng build && ng test --watch=false && ng lint` OK y, en la raíz, `npm run lint && npm run build` OK.

---

## Decisiones

- **Sí:** reutilizar el proyecto Vercel de Angular como producción cambiando sus variables a Supabase prod. Razón: la URL ya es pública y validada; los dos proyectos están configurados igual; evita un tercer proyecto.
- **Sí:** sin staging propio tras el cambio (probar en local hasta la SPEC 29). Razón: decisión del usuario; no mantener tres proyectos.
- **Sí:** la URL de Next redirige a Angular con 307 durante la gracia. Razón: una sola web de prod; los navegadores cachean el 308 indefinidamente y un rollback no devolvería a Next a quien ya visitó la URL. El 308 va en la SPEC 29.
- **Sí:** periodo de gracia hasta empezar la SPEC 29, con el proyecto Next intacto y desplegable. Razón: decisión del usuario; permite rollback sin rebuild.
- **Sí:** Site URL de Supabase prod → Angular y Redirect URLs de ambas apps. Razón: los emails de confirmación y recuperación usan Site URL; mantener las de Next permite el rollback sin tocar Supabase.
- **Sí:** Claude solo lee en prod; las escrituras las prueba el usuario con checklist. Razón: mismos controles de seguridad que con Next (rol `claude_reader`, SPEC 17), solo cambia la tecnología.
- **Sí:** rollback por Instant Rollback/`git revert` en el proyecto Next. Razón: es inmediato y no requiere rebuild.
- **Sí:** quitar `noindex` en prod. Razón: producción debe poder indexarse; el `noindex` era solo de staging.
- **Aceptado:** quienes tenían sesión en Next deben iniciarla de nuevo en Angular (cookies por dominio; el origen cambia).
- **No:** tercer proyecto Vercel, dominio propio, previews por rama.
- **No:** mantener las dos webs vivas sin redirect. Razón: dos webs de prod contra la misma BD sin ventaja real.
- **No:** redirect 308 ya. Razón: se cachea en el navegador y complica el rollback.
- **No:** migraciones nuevas. Razón: el esquema de prod ya lo cubre Next.

---

## Riesgos

| Riesgo                                                           | Mitigación                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Variables de prod mal copiadas (CSRF 403, auth o datos fallan)   | Tabla de variables en el runbook; `curl /api/games/snake` y smoke manual antes del merge         |
| Emails de confirmación o recuperación con Site URL antigua       | Cambio de Site URL en el orden del cambio; smoke de registro y recuperación                      |
| Redirect 308 cacheado dificultaría el rollback                   | 307 durante la gracia; 308 en la SPEC 29                                                         |
| Fallo en prod con datos reales                                   | Next sigue desplegable; rollback documentado (Instant Rollback + Site URL); criterio de rollback |
| Sesiones existentes de Next no pasan a Angular                   | Aceptado; los usuarios inician sesión de nuevo                                                   |
| Se olvida volver la _Production Branch_ a `master` tras el merge | Último punto del orden del cambio y criterio del paso 4                                          |
| Cuota de Resend de prod por el formulario de contacto sin límite | Aceptado (paridad con Next); límite de contacto en spec futura                                   |
| Cuenta de prueba queda en prod                                   | El smoke termina borrando la cuenta desde `/perfil`; comprobar con `select` de solo lectura      |
| Claves de prod expuestas en el runbook o el chat                 | Nunca en el repo; `grep` en el paso 2; rotar si se expone                                        |
| Arranque en frío de la función aumenta TTFB y LCP                | Medir en Lighthouse; spec de rendimiento posterior si es relevante                               |
| Sin staging, probar la SPEC 29 solo en local                     | Aceptado; la SPEC 29 se valida con `ng build && ng test && ng lint` y smoke local                |

---

## Qué **no** entra en esta spec

- Retirada de Next, mover `lib/` y `angular/` a la raíz y tooling (SPEC 29).
- Redirect 308, dominio propio, previews y nuevo staging.
- Migraciones, CSP/HSTS, límite de contacto/login, `robots.txt` y sitemap.
- Cambios de UI en reproductor, mando o HUD.

Cada uno, si llega, va en su propia spec.
