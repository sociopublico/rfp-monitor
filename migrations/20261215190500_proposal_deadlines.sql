-- migrate: up
alter table public.rms_proposals
  add column submission_deadline date,
  add column questions_deadline date;

notify pgrst, 'reload schema';

-- migrate: down
-- Borra las dos fechas. Los valores cargados no vuelven.
alter table public.rms_proposals
  drop column submission_deadline,
  drop column questions_deadline;

notify pgrst, 'reload schema';
