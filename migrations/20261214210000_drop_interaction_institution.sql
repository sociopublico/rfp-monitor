-- migrate: up
-- La institución de una interacción sale de las personas vinculadas.
alter table public.rms_interactions drop column institution_id;

-- migrate: down
-- No restaura los institution_id que tenía cada interacción.
alter table public.rms_interactions
  add column institution_id uuid references public.rms_institutions (id) on delete set null;

create index idx_rms_interactions_institution on public.rms_interactions (institution_id);
