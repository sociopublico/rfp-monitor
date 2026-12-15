-- migrate: up
alter table public.rms_proposals drop column next_follow_up_at;

notify pgrst, 'reload schema';

-- migrate: down
-- No recupera las fechas que había en esta columna.
alter table public.rms_proposals add column next_follow_up_at date;

notify pgrst, 'reload schema';
