-- migrate: up
-- Una propuesta con Should we apply? = no no está cancelada: no tiene estado.
alter table public.rms_proposals alter column proposal_status drop not null;

update public.rms_proposals
set proposal_status = null
where proposal_status = 'cancelled'
  and presentamos = 'no'
  and proposal_date >= '2026-01-01'
  and proposal_date <= '2026-12-31';

-- migrate: down
-- Vuelve a cancelled las de 2026 con presentamos = no que quedaron sin estado.
update public.rms_proposals
set proposal_status = 'cancelled'
where proposal_status is null
  and presentamos = 'no'
  and proposal_date >= '2026-01-01'
  and proposal_date <= '2026-12-31';

alter table public.rms_proposals alter column proposal_status set not null;
