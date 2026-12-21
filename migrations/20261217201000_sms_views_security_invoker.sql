-- migrate: up
-- Estas vistas corrían como el dueño y anon tenía SELECT. Con security_invoker
-- vale el RLS de quien consulta, y anon deja de poder leerlas.

alter view public.person_week_load set (security_invoker = true);
alter view public.person_week_load_detail set (security_invoker = true);

revoke all on table public.person_week_load from public, anon;
revoke all on table public.person_week_load_detail from public, anon;

-- migrate: down
-- Vuelve a ejecutar las vistas como el dueño y le devuelve el acceso a anon.

alter view public.person_week_load set (security_invoker = false);
alter view public.person_week_load_detail set (security_invoker = false);

grant select, insert, update, delete, truncate, references, trigger on table public.person_week_load to anon;
grant select, insert, update, delete, truncate, references, trigger on table public.person_week_load_detail to anon;
