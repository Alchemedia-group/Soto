-- The only account allowed is the company's own Gmail address. Anyone else who tries to sign up is refused by the database,
-- so nobody can claim the app before the owner does. Replaces the trigger function only; no data is touched.
create or replace function public.only_one_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(7001);
  if lower(coalesce(new.email, '')) <> 'sotoinstalacionesintegrales@gmail.com' then
    raise exception 'owner_email_only' using errcode = 'P0001';
  end if;
  if exists (select 1 from auth.users) then
    raise exception 'owner_already_exists' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
