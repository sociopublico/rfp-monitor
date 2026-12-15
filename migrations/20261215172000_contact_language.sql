-- migrate: up
update public.rms_contacts
set idioma = 'spanish'
where idioma = 'Español';

update public.rms_contacts
set idioma = 'english'
where idioma = 'Inglés';

-- migrate: down
update public.rms_contacts
set idioma = 'Español'
where idioma = 'spanish';

update public.rms_contacts
set idioma = 'Inglés'
where idioma = 'english';
