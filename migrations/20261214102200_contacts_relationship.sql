-- migrate: up
alter table public.rms_contacts
  add column relationship text;

alter table public.rms_contacts
  add constraint rms_contacts_relationship_check
  check (
    relationship is null
    or relationship in ('former_client', 'potential_client', 'client', 'other')
  );

-- migrate: down
-- Quita la columna y los valores que se hayan guardado ahí.
alter table public.rms_contacts drop constraint rms_contacts_relationship_check;
alter table public.rms_contacts drop column relationship;
