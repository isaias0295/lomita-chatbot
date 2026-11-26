-- FASE 2: contenidos editables y estadísticas. Ejecutar en el SQL Editor de Supabase.
-- Lomita funciona sin esto; si se configura, la base reemplaza/agrega intenciones a los JSON locales.

create table if not exists public.intents (
  id          text primary key,
  data        jsonb not null,            -- misma estructura que un item de src/data/intents/*.json
  activo      boolean not null default true,
  updated_at  timestamptz not null default now()
);

create table if not exists public.chat_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  text,
  type        text not null,             -- open | message | fallback | feedback | action | reset
  intent_id   text,
  detail      jsonb
);

alter table public.intents     enable row level security;
alter table public.chat_events enable row level security;

-- El público (clave anon) puede LEER intenciones activas y ESCRIBIR eventos. Nada más.
create policy "leer intenciones activas" on public.intents     for select to anon using (activo);
create policy "registrar eventos"        on public.chat_events for insert to anon with check (true);
-- La edición de `intents` y la lectura de `chat_events` quedan para usuarios autenticados del municipio.
create policy "editar intenciones" on public.intents     for all    to authenticated using (true) with check (true);
create policy "leer eventos"       on public.chat_events for select to authenticated using (true);

-- Consultas que Lomita NO entendió (para agregar contenido nuevo)
create or replace view public.consultas_sin_respuesta as
  select detail->>'text' as consulta, count(*) as veces, max(created_at) as ultima
  from public.chat_events
  where type = 'fallback' and detail->>'text' is not null
  group by 1 order by veces desc;

-- Temas más consultados
create or replace view public.temas_mas_consultados as
  select intent_id, count(*) as veces
  from public.chat_events
  where type = 'message' and intent_id is not null
  group by 1 order by veces desc;

-- Satisfacción por tema
create or replace view public.satisfaccion_por_tema as
  select intent_id,
         count(*) filter (where detail->>'value' = 'up')   as si,
         count(*) filter (where detail->>'value' = 'down') as no
  from public.chat_events where type = 'feedback' group by 1 order by no desc;
