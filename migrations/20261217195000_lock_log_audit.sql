-- migrate: up
-- log_audit anota eventos de la app. No firma cambios de tablas: eso lo hace el trigger audit_row.
-- Un anónimo no puede ejecutarla, y nadie puede usarla para plantar una acción db.* o un snapshot.

create or replace function public.log_audit(
  p_action text,
  p_path text default null,
  p_resource_type text default null,
  p_resource_id text default null,
  p_payload jsonb default '{}'::jsonb,
  p_ok boolean default true,
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path to public, private
as $function$
begin
  if p_action is null
     or btrim(p_action) = ''
     or p_action like 'db.%'
     or p_action like 'auth.%'
     or coalesce(p_payload, '{}'::jsonb) ? '_snap' then
    raise exception 'Acción no permitida';
  end if;
  if octet_length(coalesce(p_payload, '{}'::jsonb)::text) > 8000 then
    raise exception 'payload too large';
  end if;
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión.';
  end if;
  perform private.log_audit(
    p_action, p_path, p_resource_type, p_resource_id, p_payload, p_ok, p_error
  );
end;
$function$;

revoke execute on function public.log_audit(text, text, text, text, jsonb, boolean, text) from public, anon;
revoke execute on function private.log_audit(text, text, text, text, jsonb, boolean, text) from public, anon, authenticated;

-- migrate: down
-- Vuelve a dejar la RPC abierta, incluida la ejecución anónima.

create or replace function public.log_audit(
  p_action text,
  p_path text default null,
  p_resource_type text default null,
  p_resource_id text default null,
  p_payload jsonb default '{}'::jsonb,
  p_ok boolean default true,
  p_error text default null
)
returns void
language sql
security definer
set search_path to public, private
as $function$
  select private.log_audit(p_action, p_path, p_resource_type, p_resource_id, p_payload, p_ok, p_error)
$function$;

grant execute on function public.log_audit(text, text, text, text, jsonb, boolean, text) to anon;
grant execute on function private.log_audit(text, text, text, text, jsonb, boolean, text) to authenticated;
