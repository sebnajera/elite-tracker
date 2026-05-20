# Content Tracker — "Elite Tracker"

Plataforma de accountability gamificada para creación de contenido (Instagram, YouTube, Podcast).
Objetivo: mantenerte consistente subiendo y creando, con dopamine release real (anillos, confetti, streaks) y reconexión emocional diaria con el "por qué".

## Decisiones (2026-05-16)
- **Persistencia:** Vercel + cloud sync (Supabase). Fallback a localStorage si no hay llaves configuradas (uso inmediato + migración transparente).
- **Modelo de tracking:** Híbrido — checkboxes diarios de hábito + contador de piezas por canal/mes.
- **Metas:** Configurables en la app (pantalla Metas).
- **Frases coach:** Mezcla rotativa — historia personal real + universales sobre impacto/legado. Nunca cheesy.

## v6 2026-05-16: Dashboard visual + stakes reales
Basado en la referencia DART Dashboard 2024. "Actividad" → **Dashboard**:
- KPIs: racha, cumplimiento hoy/semana/mes (% sobre items rastreables del día =
  Lun-Vie producción+deliverable + hábitos; finde solo hábitos).
- **Stakes reales**: `config.reward` / `config.punishment`. Día al 100% →
  recompensa desbloqueada; si no, queda el castigo. Card en Dashboard +
  mini-línea en agenda Semana + editable en Metas.
- **Gráficas SVG sin dependencias** (`Charts.tsx`): Trend (cumplimiento 30d,
  área+línea), Bars (mes a mes), Sparkline (hábito 8 sem).
- Panel por hábito: dots de la semana + racha + sparkline 8 semanas.
- Rollup mensual (6 meses): % cumplimiento + sesiones + reels + LF + Pod
  (tabla + barras), estilo DART Summary.
- Se mantiene heatmap + rings "cerca de la meta".
Pendiente Fase posterior (del DART, no crítico): métricas de salud
cuantitativas (sueño/peso/meditación min) como series con tendencia.

## v5 2026-05-16: IG en kanban + hábitos + rewards aleatorios
- **Instagram vuelve al Tablero** como canal kanban (reels individuales) además
  de la vista de sesiones. order = [ig, yt, podcast].
- **Daily habit tracker** configurable: Gym/Meditar/Leer default, editable en
  Metas (emoji, nombre, meta semanal 0-7). Gym dejó de ser check fijo → es un
  hábito; barra semanal lee del hábito. `state.habitLog[fecha][habitId]`.
  Racha por hábito + 🔥 en el botón.
- **Rotación de batch por ancla**: `config.rotationAnchor` = lunes que corre S1;
  cada lunes avanza S1→S2→S3A→S3B→… "Correr la rotación" = ±1 sem el ancla
  (Metas). Default = lunes de la PRÓXIMA semana (decisión: "comienza la
  siguiente semana"). Reemplaza el modelo weekOfMonth/weekday (igSchedule out).
- **Rewards NO predecibles** (dopamina, decisión el usuario): `confetti.celebrate()`
  elige variante al azar (burst/fountain/sideCannons/stars/fireworks/bigPop),
  18% sube de nivel sin avisar, 12% chispa extra. `reward()` rota el mensaje
  (frase normal / SURPRISE / STREAK). Registro rutinario = `tick()` refuerzo
  intermitente (34% nada, resto sorpresa/streak/active-log). Hitos de racha
  [3,7,14,21,30,50,75,100,150,200,365] disparan celebración grande inesperada.
- Heatmap Actividad ahora incluye dayChecks (producción/deliverable) + hábitos.
- Referencia DART Dashboard 2024 leída y archivada en `reference/`
  (`REFERENCE-NOTES.md`). Rediseño del dashboard con gráficas + reward/punishment
  = fase deliberada aparte, pendiente de priorizar.

## v4 2026-05-16: capa de productividad (Semana)
Elite Tracker absorbe el productivity system (todo en un solo sitio). Nueva pestaña
**Semana** = home. Decisiones de diseño: scheduler interno ahora · vista semana
con horas + mes resumen · check diario de bloques clave (Producción/Gym/
Deliverable). Metas añadidas: Gym 5/sem, Long-form 2/sem, Podcast 1/sem
(corregido de 3), reels 40/mes vía sesiones.

- Bloques fijos Lun-Vie (06:00 bebé+caminata → 17:30 sin cámara). Producción
  9-12 sagrado. Gym 12:30-14:00.
- Plan por día: Lun=batch IG (rotación de lunes), Mar=LF#1, Mié=Podcast,
  Jue=LF#2, Vie=prep/KPIs. Sáb/Dom familia+buffer.
- **Rotación de lunes** reconcilia igSchedule: Sem1→S1, Sem2→S2, Sem3→S3A,
  Sem4→S3B, 5º lunes→buffer. El lunes de batch ES la sesión IG.
- Check diario `dayChecks{produccion,gym,deliverable}`. Conteos semanales:
  Gym (5), LF=deliverables Mar+Jue (2), Podcast=deliverable Mié (1).
- Alerta banco bajo (≤8 reels). Confetti: 3/3 del día = chico; meta semanal
  (gym/LF/podcast) = mediano.

### Fase 2 — Google Calendar (NO en v4, requiere infra)
Sync bidireccional decisión de diseño. Necesita: deploy en Vercel + funciones
serverless (OAuth callback + refresh de token), proyecto Google Cloud con
OAuth consent (scope calendar.events), almacenamiento de tokens (Supabase),
y motor de sync con resolución de conflictos (tracker ↔ GCal). NO cabe en la
SPA estática actual. Plan: cuando esté deployado, agregar `/api/gcal/*`
(Vercel functions), tabla `gcal_tokens`, y un push de eventos derivado de
`dayPlan` + sesiones. Alternativa intermedia descartada: export .ics.

## PIVOTE 2026-05-16 (v3): Instagram = sesiones de filmación
Llegó la Instagram Bible (ver `INSTAGRAM-BIBLE.md`). IG NO usa el kanban:
su modelo real es **batch filming → banco → posteo diario**. 4 días de
estudio = 1 mes de contenido. La palanca de accountability = ¿hiciste las
4 sesiones? Decisión de diseño: sesiones-first + calendario con días de
filmación; si no filma el día programado queda **Atrasada** pero la
completa otro día y **sigue contando** para las 4 del mes.

Tabs: **📸 Instagram** (sesiones del mes con estado programada/hoy/atrasada/
hecha + banco + cadencia posteo ToFu/MoFu por formato) · **Tablero**
(kanban solo YT/Podcast) · **Actividad** (heatmap; filmar pesa fuerte) ·
**Metas** (programación de sesiones semana+día, cadencia, metas YT/Pod).

Modelo: `FilmingSession{type,month,scheduledDate,completedDate,bankedVideos}`,
`IGPost{date,formatId,funnel}`, `FORMATS` (Zona1/2 + ToFu/MoFu + sesión),
`SESSION_DEFS` (S1=19,S2=13,S3A=4,S3B=3 + shotlist). Banco = filmado−posts.
Confetti: filmar = medium + frase; 4/4 = big "mes cubierto"; cadencia
semanal completa = medium.

## PIVOTE 2026-05-16 (v2): Kanban
El modelo de checkboxes diarios por etapa NO reflejaba la realidad (prep/grabación/
publicación pasan en días distintos, batch recording). Se cambió a **Kanban**:
la pieza (card) es la unidad y avanza por etapas en días distintos.

## Etapas (columnas del Kanban)
Ideación → Prep → Grabación → Publicado (Publicado = done, cuenta a la meta)

## Secciones (v2)
1. **Tablero** — frase coach arriba, toggle de canal (Todos/IG/YT/Podcast),
   pace strip (publicadas mes/semana + ritmo proyectado), Kanban 4 columnas.
   Card: título, chip de canal, link de Drive, notas, mover ‹ › o drag&drop.
2. **Actividad** — heatmap estilo GitHub/Skool (1 cuadrito = 1 día, año completo,
   verde). Actividad = crear o mover cualquier card. Streak + rings de meta + ritmo.
3. **Metas** — meta mensual/semanal por canal, nombres.

Card: `{ id, channel, stage, title, notes, driveUrl, createdAt, publishedAt, history[] }`.
`history` (cada transición de etapa) alimenta el heatmap.

## Gamificación
- Streak global y por canal (días consecutivos con actividad).
- Anillos de progreso que se llenan con cada pieza hacia la meta semanal/mensual.
- Confetti escalado: día completo (chico) → meta semanal (mediano) → meta mensual (grande fullscreen).
- Frase de felicitación contextual al lograr cada timeframe (no se repite el mismo confetti dos veces por periodo).

## Modelo de datos
- `config` (singleton): canales + metas (mensual/semanal por canal).
- `days`: `{ [fecha]: { [canal]: { ideacion, prep, grabar, subir } } }` — hábito diario.
- `pieces`: `[{ id, channel, title, completedAt }]` — contador de piezas publicadas.
- `celebrations`: registro de qué confetti ya disparó por periodo (no repetir).

## Stack
Vite + React + TypeScript, CSS custom (sin build de Tailwind), `@supabase/supabase-js`, `canvas-confetti`. Deploy estático en Vercel.

## Fase 2 (futuro, no ahora)
Integraciones: vidIQ, Instagram, analytics → entender qué contenido funcionó mejor y cerrar el loop con la ideación.

## Setup Supabase (cuando se active cloud sync)
Ver `SUPABASE.sql` y variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
