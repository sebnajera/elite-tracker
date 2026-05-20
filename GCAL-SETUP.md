# Google Calendar — setup (una sola vez)

La integración ya está en el código (`app/api/gcal/*`). Falta config en
Supabase y Vercel. ~5 min.

## 1. Supabase — tabla de tokens
SQL Editor → correr:

```sql
create table if not exists gcal_tokens (
  id int primary key default 1,
  refresh_token text,
  updated_at timestamptz default now(),
  constraint gcal_tokens_singleton check (id = 1)
);
-- RLS ON sin policy: anon NO puede leerla. Solo la service key (servidor) la lee.
alter table gcal_tokens enable row level security;

-- Asistente: guarda el último review de conflictos (lo escribe el cron).
create table if not exists gcal_review (
  id int primary key default 1,
  data jsonb,
  generated_at timestamptz default now(),
  constraint gcal_review_singleton check (id = 1)
);
alter table gcal_review enable row level security;
```

**Cron diario:** ya está en `vercel.json` (`/api/gcal/review` a las 12:30 UTC
≈ 6:30 CT). Vercel lo activa solo al desplegar. Revisa los próximos 14 días,
detecta choques con Producción/Gym y deja las sugerencias listas.

Luego Supabase → Project Settings → API → copia la llave **`secret`**
(`sb_secret_...`). Es la de servidor; NUNCA va al cliente ni al repo.

## 2. Vercel — variables de entorno
Settings → Environment Variables → agrega (Production + Preview):

| Variable | Valor |
|---|---|
| `GOOGLE_CLIENT_ID` | `(tu Client ID de Google Cloud, termina en .apps.googleusercontent.com)` |
| `GOOGLE_CLIENT_SECRET` | (el `GOCSPX-...` que generaste en Google Cloud) |
| `APP_URL` | `https://TU-APP.vercel.app` |
| `SUPABASE_SERVICE_KEY` | (la llave `sb_secret_...` de Supabase) |

`VITE_SUPABASE_URL` ya existe → las funciones la reusan.

## 3. Google Cloud — verifica el redirect URI
APIs y servicios → Credenciales → tu OAuth client → en "URI de
redireccionamiento autorizados" debe estar EXACTO:

```
https://TU-APP.vercel.app/api/gcal/callback
```

## 4. Redeploy
Vercel → Deployments → Redeploy (o push, si ya quedó el auto-deploy).

## 5. Usar
App → Metas → sección **Google Calendar** → "Conectar Google Calendar"
→ login Google (sale aviso "app no verificada" → Continuar, es tu app en
modo testing) → vuelve a la app → "Sincronizar ahora".

Empuja: bloque Producción 9-12 + Gym 12:30-14:00 (Lun-Vie, 4 semanas) +
sesiones de batch. Es idempotente: re-sincronizar actualiza, y lo que
quitas del tracker se borra del calendario.

## Asistente (chat con Claude) — 1 variable
Para que funcione el chat (botón ✦ abajo a la derecha):
1. console.anthropic.com → API Keys → crea una key.
2. Vercel → Environment Variables (Production) → agrega:
   - `ANTHROPIC_API_KEY` = la key de Anthropic
   - (opcional) `ASSISTANT_MODEL` = `claude-sonnet-4-6` (default)
3. Redeploy. Costo: centavos por conversación, lo pagas vía Anthropic.
El asistente ve tu contexto en vivo (tracker, calendario, conflictos,
metas, hábitos), asesora, y propone acciones que TÚ autorizas (1 tap).
Notas de voz: botón 🎙 (usa el dictado del navegador, gratis).

## Seguridad
El refresh_token vive en `gcal_tokens` con RLS ON y solo se lee con la
service key del lado servidor. El secret de Google solo en env de Vercel,
nunca en el repo.
