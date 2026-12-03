-- How many days a quote stays valid (default 30 in the app; each quote can change it). Only ADDS a column and
-- replaces the public quote function so the client's page shows the right "valid until" date.
alter table public.docs add column if not exists valid_days integer;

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
    'number', d.number, 'date', d.date, 'status', d.status, 'valid_days', d.valid_days,
    'lines', coalesce((select jsonb_agg(l - 'id') from jsonb_array_elements(d.lines) as l), '[]'::jsonb),
    'irpf', d.irpf, 'notes', d.notes, 'notes_tr', d.notes_tr, 'lang', coalesce(d.lang, 'es'),
    'deposit', d.deposit,
    -- only amount and date: private notes / methods never leave the account
    'payments', coalesce((select jsonb_agg(jsonb_build_object('amount', p->'amount', 'date', p->'date')) from jsonb_array_elements(coalesce(d.payments, '[]'::jsonb)) as p), '[]'::jsonb),
    'client_name', cname, 'response', d.response,
    'company', jsonb_build_object('name', s->>'companyName', 'nif', s->>'nif', 'address', s->>'address', 'phone', s->>'phone', 'email', s->>'email', 'iban', s->>'iban', 'bizum', s->>'bizum')
  );
end;
$$;
