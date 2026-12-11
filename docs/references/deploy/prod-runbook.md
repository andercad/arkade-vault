# Runbook: producción (Supabase prod + Vercel)

Claude **no** escribe en prod: solo lee con el rol `claude_reader` (apartado 7). Todo lo demás lo haces tú en los paneles. Solo estructura + seeds (los usuarios y puntuaciones de prueba de dev no se migran).

Producción son **dos proyectos de Vercel** sobre el mismo repositorio y la misma base de datos (SPEC 28):

- **Angular** (`angular/`, `angular/vercel.json`): la web de producción. Antes era el staging de la SPEC 27 (ver `staging-angular-runbook.md`, histórico).
- **Next** (raíz, `vercel.json`): desde la SPEC 28 solo redirige (307) a Angular. Sigue desplegable para el rollback hasta la SPEC 29.

Placeholders: `<PROD_REF>` (Project Settings → General → Reference ID), `<ANGULAR_URL>` (`https://arkade-vault-eight.vercel.app`, sin `/` final), `<ANGULAR_HOST>` (la misma URL sin `https://`), `<NEXT_URL>` (`https://arkade-vault-nextjs.vercel.app`), `<SPEC_BRANCH>` (`spec-28-angular-cambio-produccion`).

> Nunca pegues claves ni tokens en el repo, en este archivo ni en el chat con Claude. Los valores reales viven solo en los paneles de Vercel y Supabase. Si alguno se expone, rótalo.

## 1. Base de datos (SQL Editor de prod)

1. Opcional, comprobar que prod está vacío: `select count(*) from information_schema.tables where table_schema = 'public';` → debe dar 0.
2. Copiar **todo** `docs/references/deploy/prod-setup.sql`, pegarlo en SQL Editor y ejecutar. Una sola vez (si se repite, falla porque las tablas ya existen).
3. Ejecutar `docs/references/deploy/verify-prod.sql` y comparar con la línea base de abajo.

El script equivale a las migraciones 0001-0012 consolidadas. No deja historial de migraciones en prod: los cambios futuros se aplican pegando el SQL nuevo en el SQL Editor.

### Migración 0013 (SPEC 18): solo con sesión se guarda puntuación

`prod-setup.sql` (0001-0012) **no** la incluye. Pegar a mano `docs/supabase/migrations/0013_scores_solo_usuarios.sql` en el SQL Editor de prod **antes o junto al despliegue** de la UI de SPEC 18. **Borra de forma irreversible** las puntuaciones con `user_id is null`: si se quieren conservar, exportarlas antes (`select * from public.scores where user_id is null;`). Después, `verify-prod.sql` debe mostrar la policy `scores insert usuario` (y no `scores insert anónimo`).

## 2. Auth (panel prod → Authentication)

- **Providers → Email**: "Confirm email" ON; longitud mínima 8 y requisitos minúscula + mayúscula + dígito + símbolo.
- **Providers → Google / GitHub**: client id/secret; en Google Cloud y GitHub añadir el callback `https://<PROD_REF>.supabase.co/auth/v1/callback`.
- **URL Configuration**: ver apartado 5.2 (Site URL y Redirect URLs de Angular y de Next).
- **Rate Limits**: sign-ups y sign-ins 10 por 5 min.
- **IP Address Forwarding**: ON.
- **SMTP**: configurar uno propio (p. ej. Resend); el de Supabase por defecto casi no envía emails.

## 3. Vercel: variables de entorno

Solo entorno **Production** (desmarcar Preview y Development). Cada proyecto tiene sus variables.

### Proyecto Angular (producción, SPEC 28)

Todas son de servidor, sin prefijo público. Settings → Environment Variables:

| Variable                   | Valor                                                                          |
| -------------------------- | ------------------------------------------------------------------------------ |
| `SUPABASE_URL`             | `https://<PROD_REF>.supabase.co`                                               |
| `SUPABASE_PUBLISHABLE_KEY` | clave publicable de prod (Settings → API Keys)                                 |
| `SUPABASE_SECRET_KEY`      | clave secreta de prod; marcar **Sensitive**                                    |
| `SITE_URL`                 | `<ANGULAR_URL>`, sin `/` final (fija el `Origin` de CSRF y las redirecciones); no cambia respecto a staging |
| `NG_ALLOWED_HOSTS`         | `<ANGULAR_HOST>`; no cambia respecto a staging                                 |
| `RESEND_API_KEY`           | clave de Resend de prod; marcar **Sensitive**                                  |
| `CONTACT_TO_EMAIL`         | los mismos que usa Next en prod                                                |
| `CONTACT_FROM_EMAIL`       | los mismos que usa Next en prod (dominio verificado en Resend)                 |

Tras cambiar variables: **Redeploy** (las variables se leen en runtime, pero el despliegue anterior conserva las antiguas). Ajustes del proyecto (preset **Other**, Root Directory `angular`, _Include source files outside of the Root Directory_, Node 22.x o superior) como en `staging-angular-runbook.md` apartado 1.

### Proyecto Next (solo redirect y rollback)

No se toca salvo el redirect de `vercel.json` (SPEC 28). Sus variables actuales se mantienen para que un rollback funcione sin rebuild:

| Variable                               | Valor                                                  |
| -------------------------------------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://<PROD_REF>.supabase.co`                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key de prod (Settings → API Keys)          |
| `SUPABASE_SECRET_KEY`                  | secret key de prod; marcar como secret                 |
| `NEXT_PUBLIC_SITE_URL`                 | origen público de prod, sin `/` final (SPEC 20), igual que las Redirect URLs de Supabase; obligatoria: sin ella el registro falla |
| `RESEND_API_KEY`                       | clave de Resend                                        |
| `CONTACT_TO_EMAIL`                     | como dev                                               |
| `CONTACT_FROM_EMAIL`                   | como dev (dominio verificado en Resend)                |

> SPEC 20: la IP del jugador se lee de `x-vercel-forwarded-for`/`x-real-ip`/última entrada de `x-forwarded-for`; en otros hostings habría que revisar `clientIp()`. Las `NEXT_PUBLIC_*` se fijan en el build: si hubiera que cambiarlas, redeploy.

## 4. Comprobar la app

- `/` y `/juegos` listan 5 juegos.
- Jugar como invitado: al terminar solo sale "INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN"; con sesión, guardar y ver la puntuación en el ranking.
- Crear cuenta → llega el email de confirmación → login.
- Panel prod → Advisors: solo debe quedar "Leaked password protection" (requiere Pro).

## 5. Cambio a Angular (SPEC 28)

Sin esquema nuevo, pero **prod debe estar en 0014** antes del cambio: `prod-setup.sql` solo llega a 0012, así que hay que haber pegado a mano `0013_scores_solo_usuarios.sql` y `0014_sync_player_name.sql` (ver arriba). Comprobar con `verify-prod.sql` contra la línea base de abajo: debe salir `scores insert usuario` y la función `sync_scores_player_name`.

### 5.1 Orden del cambio

1. **Production Branch** del proyecto Angular = `<SPEC_BRANCH>` (Settings → Environments → Production → Branch Tracking, o Settings → Git).
2. **Variables Production** del proyecto Angular → valores de prod (apartado 3) y **Redeploy**.
3. **Supabase prod** → Authentication → URL Configuration (apartado 5.2).
4. **Verificación** de solo lectura (Claude, apartado 5.3) y **smoke manual** de escrituras (tú, apartado 5.4). Si algo falla, no sigas: ver Rollback.
5. **Merge a `master`**: se despliega Next con el redirect, que entra en vigor.
6. **Production Branch** del proyecto Angular → `master`. No olvidarlo: dejar la rama temporal como _Production Branch_ rompería los despliegues cuando se borre. Comprobar que el siguiente despliegue termina OK.
7. Medición contra `<ANGULAR_URL>`: `PERF_URL=<ANGULAR_URL> npm run perf`, `lighthouse-auditor` y `security-auditor` (solo lectura).

### 5.2 Supabase prod

Authentication → URL Configuration:

- **Site URL**: `<ANGULAR_URL>` (los emails de confirmación y recuperación la usan).
- **Redirect URLs**: añadir `<ANGULAR_URL>/auth/callback` y `<ANGULAR_URL>/auth/reset-password`. **Mantener** las de `<NEXT_URL>` hasta la SPEC 29 para que el rollback no exija tocar Supabase.
- Google y GitHub no requieren cambios (su callback es `https://<PROD_REF>.supabase.co/auth/v1/callback`).

### 5.3 Verificación de solo lectura (Claude)

| Comprobación               | Cómo                                                                       | Esperado                                                                   |
| -------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Acceso público             | `curl -s -o /dev/null -w "%{http_code}" <ANGULAR_URL>/`                    | 200                                                                        |
| Datos de prod              | `curl <ANGULAR_URL>/api/games/snake` frente a `/juegos/snake` en Next prod | `best` y `plays` iguales                                                   |
| Cabeceras en HTML          | `curl -sI <ANGULAR_URL>/`                                                  | `x-content-type-options`, `x-frame-options`, `referrer-policy`; **sin** `x-robots-tag` ni `x-powered-by` |
| Cabeceras en API y estático | igual sobre `/api/games` y `/games/snake/fruits.png`                      | las tres cabeceras, una vez cada una                                       |
| 404 real                   | `curl -s -o /dev/null -w "%{http_code}" <ANGULAR_URL>/ruta-inexistente`    | 404                                                                        |
| `/perfil` sin sesión       | `curl -sI <ANGULAR_URL>/perfil`                                            | 302 a `/login`                                                             |
| Navegador sin Supabase     | Playwright como invitado: Network en las 6 pantallas y los 5 juegos        | solo `/api/*` y `/auth/*`, nunca `supabase.co`                             |
| Secretos fuera del JS      | buscar `SUPABASE_SECRET_KEY` y `RESEND_API_KEY` en el JS servido           | sin resultados                                                             |
| Esquema                    | `verify-prod.sql` (rol `claude_reader`)                                    | coincide con la línea base                                                 |

### 5.4 Smoke manual de escrituras (tú)

Claude no escribe en prod. Usa una cuenta de prueba y márcala al terminar:

| Prueba                          | Cómo                                                                              | Hecho |
| ------------------------------- | --------------------------------------------------------------------------------- | ----- |
| Crear cuenta                    | `/login` → crear cuenta; llega el email de confirmación con enlace a `<ANGULAR_URL>` | [x]   |
| Login por email                 | iniciar sesión con el email                                                       | [x]   |
| Login por usuario               | cerrar sesión e iniciar con el username                                           | [x]   |
| Google                          | "Continuar con Google"; vuelve a `/` con sesión                                   | [x]   |
| GitHub                          | "Continuar con GitHub"; vuelve a `/` con sesión                                   | [x]   |
| Recuperar contraseña            | "¿Olvidaste tu contraseña?"; el email lleva a `/auth/reset-password`; cambiarla   | [x]   |
| Guardar puntuación              | con sesión, jugar y terminar; aparece en el leaderboard y en el Salón de la fama  | [x]   |
| `/perfil`                       | cambiar username y cambiar contraseña (pide la actual)                            | [x]   |
| Contacto                        | enviar el formulario de `/about`; llega al `CONTACT_TO_EMAIL`                     | [x]   |
| Borrar la cuenta de prueba      | `/perfil` → Zona peligrosa → Eliminar cuenta; vuelve a `/?cuenta=eliminada`       | [x]   |
| Cascada                         | `select count(*) from public.profiles where username = '<USERNAME>'` y lo mismo en `scores` (por `player_name`) → 0 | [ ]   |

Quien tenía sesión en Next debe iniciarla de nuevo en Angular (cookies por dominio): aceptado.

## 6. Rollback

**Criterio:** fallo funcional en prod, algún caso <58 FPS con CPU ×6, o error de auth/guardado que no se corrija en el día. Se ejecuta sin rebuild.

1. **Proyecto Next:** Deployments → último despliegue **sin** redirect → _Instant Rollback_. Alternativa: `git revert` del commit del redirect en `master` y redeploy.
2. **Supabase prod:** Authentication → URL Configuration → **Site URL** de vuelta a `<NEXT_URL>`. Las Redirect URLs de ambas apps siguen puestas, no hay que tocarlas.
3. **Comprobar:** `curl -sI <NEXT_URL>/juegos/snake` ya no devuelve 307, `/juegos` lista los 5 juegos y el login y el registro de Next funcionan (el email de confirmación apunta a `<NEXT_URL>`).
4. Angular puede seguir sirviendo contra prod sin afectar al rollback. Si el fallo es suyo, se deja Next como única web (el paso 1 ya retira el redirect) y se corrige Angular antes de reintentar.
5. Si la _Production Branch_ del proyecto Angular sigue siendo la rama de la spec y esta se borra, volver a `master`.

El redirect es 307 (no se cachea) a propósito: un 308 lo cachean los navegadores indefinidamente y el rollback no devolvería a Next a quien ya visitó la URL. El 308 va en la SPEC 29, cuando ya no haya rollback.

## 7. Acceso de solo lectura para Claude (opcional, pooler)

Usuario propio `claude_reader` (contraseña distinta a la de `postgres`) miembro del grupo `prod_readonly`. Solo `SELECT` en `public`; sin acceso a `auth.*`. Ejecutar en el SQL Editor de prod como `postgres`. **No guardar la contraseña en el repo**: solo en env / `.claude/settings.local.json` (gitignored).

```sql
-- 1. Rol de grupo (solo permisos, sin login)
create role prod_readonly nologin;
grant usage on schema public to prod_readonly;
grant select on all tables in schema public to prod_readonly;
alter default privileges for role postgres in schema public
  grant select on tables to prod_readonly;

-- 2. Usuario de login con su propia contraseña
create role claude_reader with
  login inherit
  password 'CAMBIAR_POR_PASSWORD_LARGA_Y_UNICA'
  nosuperuser nocreatedb nocreaterole noreplication
  bypassrls
  connection limit 3;
grant prod_readonly to claude_reader;

-- 3. Config de solo lectura (en el usuario, no se hereda del grupo)
alter role claude_reader set default_transaction_read_only = on;
alter role claude_reader set statement_timeout = '15s';
alter role claude_reader set idle_in_transaction_session_timeout = '30s';
alter role claude_reader set search_path = public;

-- 4. Sin escritura
revoke create on schema public from prod_readonly, claude_reader;
```

Si `bypassrls` da error de permisos: quitarlo del `create role` y añadir (solo prod, sin migración en dev):

```sql
create policy "prod_readonly select" on public.games    for select to prod_readonly using (true);
create policy "prod_readonly select" on public.scores   for select to prod_readonly using (true);
create policy "prod_readonly select" on public.profiles for select to prod_readonly using (true);
```

Verificación:

```sql
select rolname, rolcanlogin, rolbypassrls, rolconfig from pg_roles
where rolname in ('prod_readonly','claude_reader');

-- PG16+: postgres es admin de claude_reader pero sin opción SET → "permission denied to set role".
grant claude_reader to postgres with set true;

set role claude_reader;
select count(*) from public.scores;          -- OK
insert into public.games(id) values ('x');   -- debe fallar
select count(*) from auth.users;             -- debe fallar (permission denied)
reset role;

-- limpiar tras probar
revoke set option for claude_reader from postgres;
```

Alternativa: probar con la cadena del pooler (abajo) y repetir los tres `select`/`insert`; valida además contraseña y pooler. Si `scores` devuelve 0 filas habiendo datos, falta `bypassrls` (usar las policies).

Conexión (Dashboard → Connect → Session pooler):

```text
postgresql://claude_reader.<PROJECT_REF>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

- Usuario = `claude_reader.<PROJECT_REF>` (lo exige Supavisor). 5432 = session mode; 6543 = transaction mode.
- Rotar: `alter role claude_reader password 'nueva';` · Bloquear: `alter role claude_reader nologin;` · Borrar: `drop role claude_reader;`

## Línea base de dev (salida de `verify-prod.sql`)

```text
ext      pg_stat_statements, pgcrypto, plpgsql, supabase_vault, unaccent, uuid-ossp
func     email_for_username secdef=true anon=false auth=false service=true
func     handle_new_user    secdef=true anon=false auth=false service=true
func     sync_scores_player_name secdef=true anon=false auth=false service=true   (tras 0014)
func     rls_auto_enable    secdef=true anon=false auth=false service=true   (solo si existe en prod)
game     arkanoid ARCADE green | asteroids SHOOTER magenta | frogger ARCADE green
         snake ARCADE green | tetris PUZZLE cyan
policy   games    | games lectura pública    | SELECT
         profiles | profiles lectura pública | SELECT
         profiles | profiles update propio   | UPDATE
         scores   | scores insert usuario    | INSERT   (tras 0013, SPEC 18)
         scores   | scores lectura pública   | SELECT
table    game_stats rls=false kind=v   (vista security_invoker)
         games rls=true kind=r | profiles rls=true kind=r | scores rls=true kind=r
trigger  on_auth_user_created
```
