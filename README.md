# Elite Tracker — Content Accountability Tracker

Plataforma gamificada para mantener consistencia creando contenido (Instagram, YouTube, Podcast).
Streaks, anillos, confetti escalado, y una frase de coach distinta cada día que reconecta con el porqué.
Stack: Vite + React + TypeScript, Supabase (sync), Vercel (deploy), Google Calendar + asistente Claude opcionales.

Diseño y decisiones: ver [SPEC.md](./SPEC.md).

## Hazlo tuyo (personaliza esto primero)

Este repo es una **plantilla para que la copies y adaptes a ti**. Lo más importante de
personalizar antes de usarla en serio:

- **[`app/src/phrases.ts`](app/src/phrases.ts)** — el banco de frases de coach. Reemplázalas con
  TU historia y TU porqué (familia, origen, legado). Es lo que hace que el sistema pegue.
- **[`INSTAGRAM-BIBLE.md`](./INSTAGRAM-BIBLE.md)** — la "biblia" del sistema de contenido (un ejemplo de
  batch filming). Reescríbela con tu nicho, formatos y cadencia.
- **[`app/src/types.ts`](app/src/types.ts)** — horario diario por defecto, metas y ciclo de sesiones.
- **[`app/api/assistant.js`](app/api/assistant.js)** — la persona del asistente (ponle tu nombre y contexto).

## Correr local

```bash
cd app
npm install
npm run dev
```

Sin configurar nada, guarda en **localStorage** (este dispositivo). Funciona desde el minuto uno.

## Activar cloud sync (Supabase) — recomendado

1. Crea un proyecto en supabase.com.
2. SQL Editor → corre [SUPABASE.sql](./SUPABASE.sql).
3. Project Settings → API → copia **Project URL** y **anon public key**.
4. En `app/`, copia `.env.example` a `.env.local` y llena:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_PASSCODE=loquesea   # opcional, gate simple
   ```
5. `npm run dev`. Ahora sincroniza entre celular y laptop.

## Deploy a Vercel

```bash
cd app
vercel        # primera vez: vincula el proyecto
vercel --prod
```

En Vercel → Project → Settings → Environment Variables: agrega las mismas
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PASSCODE`. Root directory = `app`.

## Google Calendar + asistente (opcional)

La integración de Google Calendar (OAuth, sync idempotente de bloques, detección de
conflictos) y el asistente de chat con Claude **ya están en el código** (`app/api/`).
Requieren deploy en Vercel + unas variables de entorno. Pasos one-time en
[GCAL-SETUP.md](./GCAL-SETUP.md). Si no las configuras, la app funciona igual sin ellas.

## Ideas a futuro

- Integrar vidIQ / Instagram / analytics para cerrar el loop ideación ↔ qué funcionó.

La capa de datos ya está aislada en `src/storage.ts` para extender sin reescribir la UI.
