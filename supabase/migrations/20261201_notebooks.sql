-- Notas de obra: notebooks (one per job / subcontract) with entries of hours, material and notes.
-- Only ADDS two tables (same ownership / RLS / realtime pattern as the others); nothing existing is touched.
create table if not exists public.notebooks (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '',
  client_id uuid,
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.notebook_entries (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notebook_id uuid not null,
  kind text not null check (kind in ('hours', 'material', 'note')),
  date date,
  hours numeric not null default 0,
  title text not null default '',
  qty numeric not null default 0,
  text text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists notebooks_owner_updated_idx on public.notebooks (owner, updated_at);
create index if not exists notebook_entries_owner_updated_idx on public.notebook_entries (owner, updated_at);
drop trigger if exists notebooks_touch on public.notebooks;
create trigger notebooks_touch before insert or update on public.notebooks for each row execute function public.touch_updated_at();
drop trigger if exists notebook_entries_touch on public.notebook_entries;
create trigger notebook_entries_touch before insert or update on public.notebook_entries for each row execute function public.touch_updated_at();
alter table public.notebooks enable row level security;
alter table public.notebook_entries enable row level security;
drop policy if exists "own notebooks" on public.notebooks;
create policy "own notebooks" on public.notebooks for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "own notebook entries" on public.notebook_entries;
create policy "own notebook entries" on public.notebook_entries for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
alter publication supabase_realtime add table public.notebooks, public.notebook_entries;
