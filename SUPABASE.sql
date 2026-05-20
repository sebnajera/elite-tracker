-- EL MOTOR — schema mínimo (single-user, un solo blob de estado).
-- Corre esto en el SQL Editor de tu proyecto Supabase.

create table if not exists motor_state (
  id integer primary key default 1,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint motor_state_singleton check (id = 1)
);

insert into motor_state (id, state)
values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- Single-user personal: con la anon key basta. Si quieres cerrar el acceso,
-- deja RLS deshabilitado (default) y NO publiques la URL, o agrega Supabase Auth
-- en una fase posterior.
alter table motor_state disable row level security;
