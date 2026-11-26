-- One master account. The first person to open the app creates it (email + password); after that the database
-- refuses any other sign-up, whatever the app or the public API key tries. Password recovery goes through that email.
-- Only ADDS a function and a trigger; no data is touched.

-- Lets the login screen know whether this is the first run. Returns only true/false.
create or replace function public.owner_exists()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from auth.users) $$;
grant execute on function public.owner_exists() to anon, authenticated;

create or replace function public.only_one_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(7001); -- two first-time sign-ups at once: let only one through
  if exists (select 1 from auth.users) then
    raise exception 'owner_already_exists' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists only_one_owner on auth.users;
create trigger only_one_owner before insert on auth.users for each row execute function public.only_one_owner();
