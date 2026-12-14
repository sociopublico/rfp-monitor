-- migrate: up
-- Un contacto puede quedar en un área de su institución. El área es opcional.
-- Borrar un área que todavía tiene contactos falla.

alter table public.rms_areas
  add constraint rms_areas_id_institution_key unique (id, institution_id);

alter table public.rms_contacts
  add column area_id uuid;

alter table public.rms_contacts
  add constraint rms_contacts_area_needs_institution
  check (area_id is null or institution_id is not null);

alter table public.rms_contacts
  add constraint rms_contacts_area_same_institution
  foreign key (area_id, institution_id)
  references public.rms_areas (id, institution_id);

notify pgrst, 'reload schema';

-- migrate: down
-- Quita el vínculo. El área elegida en cada contacto no vuelve.
alter table public.rms_contacts drop constraint rms_contacts_area_same_institution;
alter table public.rms_contacts drop constraint rms_contacts_area_needs_institution;
alter table public.rms_contacts drop column area_id;
alter table public.rms_areas drop constraint rms_areas_id_institution_key;

notify pgrst, 'reload schema';
