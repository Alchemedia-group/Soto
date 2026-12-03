-- Automatic translation of quotes / invoices: remember which translations were made by the machine
-- (and from which Spanish text) so a person's own corrections are never overwritten. Only ADDS a column.
alter table public.docs add column if not exists notes_tr_src jsonb;
