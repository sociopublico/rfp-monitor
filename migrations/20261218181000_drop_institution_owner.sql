-- migrate: up
-- La institución no tiene dueño. En la base local la columna estaba vacía en las 556 filas.
-- Producción: correr este up a mano en el SQL editor después del merge a main,
-- cuando el CRM publicado ya no lee ni escribe rms_institutions.owner_user_id.
-- Si se corre antes, la lista y la ficha de instituciones dejan de cargar.
-- El drop descarta los dueños que hubiera en producción.
alter table public.rms_institutions drop column owner_user_id;

-- migrate: down
-- No restaura los dueños que hubiera habido.
alter table public.rms_institutions
  add column owner_user_id uuid references auth.users (id) on delete set null;

create index idx_rms_institutions_owner on public.rms_institutions (owner_user_id);
