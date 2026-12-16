-- migrate: up
-- Un seguimiento es de una persona. La institución no se guarda en la tarea.
alter table public.rms_followups drop column institution_id;

-- migrate: down
-- No restaura los institution_id que tenía cada seguimiento.
alter table public.rms_followups
  add column institution_id uuid references public.rms_institutions (id) on delete set null;

create index idx_rms_followups_institution on public.rms_followups (institution_id);
