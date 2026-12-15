-- migrate: up
alter table public.rms_proposals
  add column contract_amount numeric;

notify pgrst, 'reload schema';

-- migrate: down
-- Borra el monto de contrato. Los valores cargados no vuelven.
alter table public.rms_proposals
  drop column contract_amount;

notify pgrst, 'reload schema';
