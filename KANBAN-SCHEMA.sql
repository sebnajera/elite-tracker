-- ============================================================================
-- EL MOTOR — Kanban relacional (OPCIONAL / referencia)
-- ----------------------------------------------------------------------------
-- La app corre HOY con el modelo blob (tabla motor_state, ver SUPABASE.sql):
-- single-user, sin login, fallback localStorage. Cero fricción.
--
-- Este archivo es la versión relacional para si algún día quieres tablas
-- propias (multi-board, queries, integraciones Fase 2). Adaptado de un
-- schema de kanban genérico:
--   - SIN auth.users / SIN RLS (single-user personal, no login)
--   - + columna `channel` (ig | yt | podcast) que el original no tenía
--   - project_folder_url = link de Google Drive de la pieza
-- ============================================================================

create table if not exists board_stages (
  id        text primary key,           -- 'ideacion' | 'prep' | 'grabacion' | 'publicado'
  name      text not null,
  position  int  not null
);

insert into board_stages (id, name, position) values
  ('ideacion',  'Ideación',  0),
  ('prep',      'Prep',      1),
  ('grabacion', 'Grabación', 2),
  ('publicado', 'Publicado', 3)
on conflict (id) do nothing;

create table if not exists board_cards (
  id                  uuid primary key default gen_random_uuid(),
  channel             text not null check (channel in ('ig','yt','podcast')),
  stage_id            text not null references board_stages(id),
  title               text not null,
  notes               text,
  project_folder_url  text,             -- link de Google Drive
  published_at        timestamptz,
  history             jsonb not null default '[]'::jsonb,  -- [{stage, at}]
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists board_cards_stage_idx   on board_cards(stage_id);
create index if not exists board_cards_channel_idx on board_cards(channel);
