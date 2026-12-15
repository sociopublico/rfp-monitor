-- migrate: up
alter table public.rms_contacts
  add column no_linkedin boolean not null default false;

alter table public.rms_contacts
  add constraint rms_contacts_no_linkedin_check
  check (not (no_linkedin and linkedin_url is not null));

notify pgrst, 'reload schema';

-- migrate: down
-- Quita la marca. Los contactos que no tenían perfil vuelven a quedar sin dato.
alter table public.rms_contacts drop constraint rms_contacts_no_linkedin_check;
alter table public.rms_contacts drop column no_linkedin;

notify pgrst, 'reload schema';
