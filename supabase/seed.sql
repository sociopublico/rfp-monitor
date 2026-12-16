-- Datos ficticios para la base local. Reemplazá el email por tu cuenta
-- @sociopublico.com antes de correr scripts/reset-local-db.js.
-- En el primer login, el trigger de Auth copia este grant a module_grants y borra la fila.

insert into public.app_modules (key, label)
values ('rms', 'RFP Socio Monitor');

insert into public.module_email_grants (email, module_key, access)
values ('dev.local@sociopublico.com', 'rms', 'write');

insert into public.rms_institutions (id, name, status, institution_type, website)
values (
  '00000000-0000-4000-8000-000000000001',
  'Example Foundation',
  'active',
  'Foundation',
  'https://example.org'
);

insert into public.rms_contacts (
  id,
  first_name,
  last_name,
  email,
  institution_id,
  idioma,
  country,
  relationship
)
values (
  '00000000-0000-4000-8000-000000000002',
  'Ada',
  'Example',
  'ada@example.org',
  '00000000-0000-4000-8000-000000000001',
  'spanish',
  'AR',
  'potential_client'
);

insert into public.rms_proposals (id, title, institution_id, proposal_status, proposal_date, currency)
values (
  '00000000-0000-4000-8000-000000000003',
  'Example proposal',
  '00000000-0000-4000-8000-000000000001',
  'draft',
  '2026-01-15',
  'USD'
);
