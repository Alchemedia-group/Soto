-- Agenda: notes and appointments with optional reminders, shared between phone and computer.
-- Only ADDS a table (same ownership / RLS / realtime pattern as the others); nothing existing is touched.
create table if not exists public.agenda (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  text text not null default '',
  date date,                 -- null = a free note without a date
  time text,                 -- 'HH:MM' local time, null = all day
  remind integer,            -- minutes before the start; null = no reminder
  client_id uuid,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists agenda_owner_updated_idx on public.agenda (owner, updated_at);
drop trigger if exists agenda_touch on public.agenda;
create trigger agenda_touch before insert or update on public.agenda for each row execute function public.touch_updated_at();
alter table public.agenda enable row level security;
drop policy if exists "own agenda" on public.agenda;
create policy "own agenda" on public.agenda for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
alter publication supabase_realtime add table public.agenda;
