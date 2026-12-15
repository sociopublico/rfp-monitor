-- migrate: up
-- Catálogo de servicios, como las etiquetas. Una propuesta puede tener varios.
-- El texto de rms_proposals.services queda: el frente deja de escribirlo en un paso aparte.

create table public.rms_services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rms_services_name_key unique (name)
);

create table public.rms_proposal_services (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.rms_proposals (id) on delete cascade,
  service_id uuid not null references public.rms_services (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint rms_proposal_services_proposal_service_key unique (proposal_id, service_id)
);

create index rms_proposal_services_service_id_idx on public.rms_proposal_services (service_id);

create trigger rms_services_set_updated_at
  before update on public.rms_services
  for each row execute function private.set_updated_at();

create trigger rms_services_stamp_actor
  before insert or update on public.rms_services
  for each row execute function private.rms_stamp_actor();

create trigger audit_rms_services
  after insert or delete or update on public.rms_services
  for each row execute function private.audit_row();

create trigger rms_proposal_services_stamp_created_by
  before insert or update on public.rms_proposal_services
  for each row execute function private.rms_stamp_created_by();

create trigger audit_rms_proposal_services
  after insert or delete or update on public.rms_proposal_services
  for each row execute function private.audit_row();

alter table public.rms_services enable row level security;
alter table public.rms_proposal_services enable row level security;

create policy rms_services_select on public.rms_services
  for select to authenticated
  using (private.module_access('rms'::text) = any (array['read'::text, 'write'::text]));

create policy rms_services_insert on public.rms_services
  for insert to authenticated
  with check (private.module_access('rms'::text) = 'write'::text);

create policy rms_services_update on public.rms_services
  for update to authenticated
  using (private.module_access('rms'::text) = 'write'::text)
  with check (private.module_access('rms'::text) = 'write'::text);

create policy rms_services_delete on public.rms_services
  for delete to authenticated
  using (private.module_access('rms'::text) = 'write'::text);

create policy rms_proposal_services_select on public.rms_proposal_services
  for select to authenticated
  using (private.module_access('rms'::text) = any (array['read'::text, 'write'::text]));

create policy rms_proposal_services_insert on public.rms_proposal_services
  for insert to authenticated
  with check (private.module_access('rms'::text) = 'write'::text);

create policy rms_proposal_services_update on public.rms_proposal_services
  for update to authenticated
  using (private.module_access('rms'::text) = 'write'::text)
  with check (private.module_access('rms'::text) = 'write'::text);

create policy rms_proposal_services_delete on public.rms_proposal_services
  for delete to authenticated
  using (private.module_access('rms'::text) = 'write'::text);

grant all on table public.rms_services to anon, authenticated, service_role;
grant all on table public.rms_proposal_services to anon, authenticated, service_role;

insert into public.rms_services (name)
values ('Editorial'), ('Narrative & Scrollytelling'), ('Website & AI');

insert into public.rms_proposal_services (proposal_id, service_id)
select proposal.id, service.id
from public.rms_proposals as proposal
join public.rms_services as service on service.name = btrim(proposal.services)
where proposal.services is not null and btrim(proposal.services) <> '';

notify pgrst, 'reload schema';

-- migrate: down
-- Borra el catálogo y los vínculos. El texto de rms_proposals.services sigue.
drop table public.rms_proposal_services;
drop table public.rms_services;

notify pgrst, 'reload schema';
