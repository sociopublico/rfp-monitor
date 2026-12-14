-- migrate: up
alter table public.rms_contacts drop column relationship_status;

-- migrate: down
-- Recrea la columna vacía. Los valores que había no vuelven.
alter table public.rms_contacts add column relationship_status text;
