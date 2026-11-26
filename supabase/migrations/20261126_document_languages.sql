-- Documents can be sent in Spanish, English, German or French (the app itself stays Spanish).
-- Only ADDS columns and replaces the public quote function; nothing existing is changed or removed.
alter table public.clients add column if not exists lang text check (lang in ('es', 'en', 'de', 'fr'));
alter table public.docs add column if not exists lang text check (lang in ('es', 'en', 'de', 'fr'));
alter table public.docs add column if not exists notes_tr jsonb;
alter table public.catalog_items add column if not exists tr jsonb;

-- The client's acceptance page needs the document language and the translated notes (line translations live inside `lines`).
create or replace function public.get_quote_for_client(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d public.docs;
  s jsonb;
  cname text;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into d from public.docs where share_token = p_token and type = 'quote' and deleted_at is null;
  if not found then return null; end if;
  select data into s from public.settings where owner = d.owner;
  select name into cname from public.clients where id = d.client_id and owner = d.owner;
  return jsonb_build_object(
    'number', d.number, 'date', d.date, 'status', d.status,
    'lines', coalesce((select jsonb_agg(l - 'id') from jsonb_array_elements(d.lines) as l), '[]'::jsonb),
    'irpf', d.irpf, 'notes', d.notes, 'notes_tr', d.notes_tr, 'lang', coalesce(d.lang, 'es'),
    'client_name', cname, 'response', d.response,
    'company', jsonb_build_object('name', s->>'companyName', 'nif', s->>'nif', 'address', s->>'address', 'phone', s->>'phone', 'email', s->>'email')
  );
end;
$$;
