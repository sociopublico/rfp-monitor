-- migrate: up
-- Ninguna fila usa sent, under_review ni paused.
alter table public.rms_proposals drop constraint rms_proposals_proposal_status_check;
alter table public.rms_proposals add constraint rms_proposals_proposal_status_check
  check (proposal_status = any (array['draft'::text, 'in_discussion'::text, 'won'::text, 'lost'::text, 'cancelled'::text]));

-- migrate: down
alter table public.rms_proposals drop constraint rms_proposals_proposal_status_check;
alter table public.rms_proposals add constraint rms_proposals_proposal_status_check
  check (proposal_status = any (array['draft'::text, 'sent'::text, 'in_discussion'::text, 'under_review'::text, 'won'::text, 'lost'::text, 'paused'::text, 'cancelled'::text]));
