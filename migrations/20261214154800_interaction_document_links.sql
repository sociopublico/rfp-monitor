-- migrate: up
-- Un documento de interacción acepta cualquier link http(s), igual que uno de contacto.
-- Institución y propuesta siguen exigiendo Drive.
alter table public.rms_documents drop constraint rms_documents_drive_url;

alter table public.rms_documents
  add constraint rms_documents_drive_url
  check (
    (
      (contact_id is not null or interaction_id is not null)
      and url ~* '^https?://'
    )
    or url ~ '^https://(drive|docs)\.google\.com/'
  );

-- migrate: down
-- Falla si una interacción ya tiene un link que no es de Drive.
alter table public.rms_documents drop constraint rms_documents_drive_url;

alter table public.rms_documents
  add constraint rms_documents_drive_url
  check (
    (
      contact_id is not null
      and url ~* '^https?://'
    )
    or url ~ '^https://(drive|docs)\.google\.com/'
  );
