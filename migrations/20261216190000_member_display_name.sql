-- migrate: up
-- El nombre corto sale de la persona de SMS vinculada al perfil.
insert into public.people (display_name)
select short.name
from (values ('Loli'), ('Glori'), ('Paul')) as short(name)
where not exists (
  select 1 from public.people pe where pe.display_name = short.name and pe.deleted_at is null
);

update public.profiles p
set person_id = pe.id
from public.people pe
where p.person_id is null
  and pe.deleted_at is null
  and (
    (lower(p.email) = 'dolores@sociopublico.com' and pe.display_name = 'Loli')
    or (lower(p.email) = 'gloriana@sociopublico.com' and pe.display_name = 'Glori')
    or (lower(p.email) = 'paul@sociopublico.com' and pe.display_name = 'Paul')
  );

insert into public.app_emails (email, app_role, person_id)
select lower(p.email), p.app_role, p.person_id
from public.profiles p
where lower(p.email) in (
  'dolores@sociopublico.com',
  'gloriana@sociopublico.com',
  'paul@sociopublico.com'
)
  and p.person_id is not null
on conflict (email) do update
set person_id = excluded.person_id
where public.app_emails.person_id is null;

drop function public.rms_members();

create function public.rms_members()
returns table(id uuid, email text, display_name text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select p.id, p.email, pe.display_name
  from public.profiles p
  left join public.people pe on pe.id = p.person_id and pe.deleted_at is null
  where auth.uid() is not null
    and private.module_access('rms') is not null
  order by pe.display_name nulls last, p.email;
$$;

grant execute on function public.rms_members() to anon, authenticated, service_role;

-- migrate: down
-- No borra las personas Loli, Glori y Paul. Les saca el vínculo solo si sigue apuntando a esa persona.
update public.profiles p
set person_id = null
from public.people pe
where p.person_id = pe.id
  and (
    (lower(p.email) = 'dolores@sociopublico.com' and pe.display_name = 'Loli')
    or (lower(p.email) = 'gloriana@sociopublico.com' and pe.display_name = 'Glori')
    or (lower(p.email) = 'paul@sociopublico.com' and pe.display_name = 'Paul')
  );

update public.app_emails ae
set person_id = null
from public.people pe
where ae.person_id = pe.id
  and (
    (lower(ae.email) = 'dolores@sociopublico.com' and pe.display_name = 'Loli')
    or (lower(ae.email) = 'gloriana@sociopublico.com' and pe.display_name = 'Glori')
    or (lower(ae.email) = 'paul@sociopublico.com' and pe.display_name = 'Paul')
  );

drop function public.rms_members();

create function public.rms_members()
returns table(id uuid, email text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select p.id, p.email
  from public.profiles p
  where auth.uid() is not null
    and private.module_access('rms') is not null
  order by p.email;
$$;

grant execute on function public.rms_members() to anon, authenticated, service_role;
