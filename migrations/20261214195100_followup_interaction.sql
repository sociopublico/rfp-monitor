-- migrate: up
-- Un seguimiento puede originarse en una interacción. Borrar la interacción deja el seguimiento.
alter table public.rms_followups
  add column interaction_id uuid references public.rms_interactions (id) on delete set null;

create index idx_rms_followups_interaction on public.rms_followups (interaction_id);

-- migrate: down
-- El down suelta el vínculo. Los seguimientos quedan.
drop index if exists public.idx_rms_followups_interaction;
alter table public.rms_followups drop column interaction_id;
