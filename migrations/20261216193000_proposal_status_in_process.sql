-- migrate: up
-- in_process reemplaza a in_discussion. Las filas que ya estaban en discusión pasan a in_process.
alter table public.rms_proposals drop constraint rms_proposals_proposal_status_check;

update public.rms_proposals
set proposal_status = 'in_process'
where proposal_status = 'in_discussion';

alter table public.rms_proposals add constraint rms_proposals_proposal_status_check
  check (proposal_status = any (array['draft'::text, 'in_process'::text, 'won'::text, 'lost'::text, 'cancelled'::text]));

-- migrate: down
-- Vuelve in_process a in_discussion.
alter table public.rms_proposals drop constraint rms_proposals_proposal_status_check;

update public.rms_proposals
set proposal_status = 'in_discussion'
where proposal_status = 'in_process';

alter table public.rms_proposals add constraint rms_proposals_proposal_status_check
  check (proposal_status = any (array['draft'::text, 'in_discussion'::text, 'won'::text, 'lost'::text, 'cancelled'::text]));
