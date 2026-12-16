const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const outPath = path.join(root, "supabase", ".baseline.sql");
const projectRef = "wcblurhmsiicxtcmzwkn";

function tokenCandidates() {
  const found = [];
  if (process.env.SUPABASE_ACCESS_TOKEN) found.push(process.env.SUPABASE_ACCESS_TOKEN.trim());
  const file = path.join(root, "rms", ".env.local");
  if (fs.existsSync(file)) {
    const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((item) => item.startsWith("SUPABASE_ACCESS_TOKEN="));
    if (line) {
      const value = line.slice("SUPABASE_ACCESS_TOKEN=".length).trim().replace(/^"|"$/g, "");
      if (value && !found.includes(value)) found.push(value);
    }
  }
  if (!found.length) throw new Error("Falta SUPABASE_ACCESS_TOKEN en el entorno o en rms/.env.local");
  return found;
}

async function query(sql) {
  let lastError = "No se pudo leer el esquema.";
  for (const accessToken of tokenCandidates()) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    });
    const text = await response.text();
    if (response.ok) {
      const data = JSON.parse(text);
      if (Array.isArray(data)) return data;
      if (data == null) return [];
      return [data];
    }
    lastError = text;
    if (response.status !== 401) break;
  }
  throw new Error(lastError);
}

async function ddl(sql) {
  const rows = await query(sql);
  return rows.map((row) => row.ddl).filter(Boolean);
}

function section(title, statements) {
  if (!statements.length) return "";
  return `\n-- ${title}\n${statements.join("\n")}\n`;
}

function orderFunctions(rows) {
  const nodes = rows.map((row, index) => ({ index, schema: row.schema, name: row.name, ddl: row.ddl }));
  const groups = new Map();
  for (const node of nodes) {
    const key = `${node.schema}.${node.name}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node);
  }
  const waiting = new Map(nodes.map((node) => [node.index, new Set()]));
  for (const node of nodes) {
    for (const [key, callees] of groups) {
      if (key === `${node.schema}.${node.name}`) continue;
      const pattern = new RegExp(`\\b${key.replace(".", "\\.")}\\s*\\(`, "i");
      if (!pattern.test(node.ddl)) continue;
      for (const callee of callees) waiting.get(node.index).add(callee.index);
    }
  }
  const ready = nodes.filter((node) => waiting.get(node.index).size === 0).map((node) => node.index);
  const placed = new Set();
  const ordered = [];
  while (ready.length) {
    const index = ready.shift();
    if (placed.has(index)) continue;
    placed.add(index);
    ordered.push(nodes[index]);
    for (const node of nodes) {
      const pending = waiting.get(node.index);
      if (pending.delete(index) && pending.size === 0) ready.push(node.index);
    }
  }
  for (const node of nodes) if (!placed.has(node.index)) ordered.push(node);
  return ordered.map((node) => node.ddl);
}

function latestAppliedStamp() {
  const names = fs
    .readdirSync(path.join(root, "migrations"))
    .filter((name) => /^\d{14}_.+\.sql$/.test(name))
    .sort();
  if (!names.length) throw new Error("No hay migraciones para marcar el baseline.");
  return names[names.length - 1].slice(0, 14);
}

async function main() {
  const through = latestAppliedStamp();
  const extensions = await ddl(`
    select format(
      'create extension if not exists %I with schema %I;',
      e.extname,
      n.nspname
    ) as ddl
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname in ('pgcrypto', 'uuid-ossp', 'pg_stat_statements')
    order by e.extname
  `);

  const enums = await ddl(`
    select format(
      'create type %I.%I as enum (%s);',
      n.nspname,
      t.typname,
      string_agg(quote_literal(e.enumlabel), ', ' order by e.enumsortorder)
    ) as ddl
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    join pg_enum e on e.enumtypid = t.oid
    where n.nspname in ('public', 'private')
      and t.typtype = 'e'
    group by n.nspname, t.typname
    order by n.nspname, t.typname
  `);

  const otherTypes = await query(`
    select n.nspname as schema, t.typname as name, t.typtype::text as kind
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname in ('public', 'private')
      and t.typtype in ('c', 'd')
      and not exists (
        select 1 from pg_class c
        where c.relnamespace = n.oid and c.relname = t.typname and c.relkind in ('r', 'v', 'p')
      )
  `);
  if (otherTypes.length) {
    throw new Error(`Hay tipos que este dump no emite: ${otherTypes.map((row) => row.name).join(", ")}`);
  }

  const tables = await ddl(`
    select format(
      'create table %I.%I (%s);',
      n.nspname,
      c.relname,
      string_agg(
        format(
          '%I %s%s%s',
          a.attname,
          pg_catalog.format_type(a.atttypid, a.atttypmod),
          case
            when a.attgenerated <> '' then format(' generated always as (%s) stored', pg_get_expr(ad.adbin, ad.adrelid))
            when a.attidentity = 'a' then ' generated always as identity'
            when a.attidentity = 'd' then ' generated by default as identity'
            when ad.adbin is not null then format(' default %s', pg_get_expr(ad.adbin, ad.adrelid))
            else ''
          end,
          case when a.attnotnull and a.attgenerated = '' then ' not null' else '' end
        ),
        ', ' order by a.attnum
      )
    ) as ddl
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef ad on ad.adrelid = c.oid and ad.adnum = a.attnum
    where n.nspname in ('public', 'private')
      and c.relkind = 'r'
    group by n.nspname, c.relname
    order by n.nspname, c.relname
  `);

  const constraints = await ddl(`
    select format(
      'alter table %I.%I add constraint %I %s;',
      n.nspname,
      c.relname,
      con.conname,
      pg_get_constraintdef(con.oid, true)
    ) as ddl
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and con.contype in ('p', 'u', 'c', 'f')
    order by case con.contype when 'p' then 1 when 'u' then 2 when 'c' then 3 else 4 end,
      n.nspname, c.relname, con.conname
  `);

  const indexes = await ddl(`
    select pg_get_indexdef(i.indexrelid) || ';' as ddl
    from pg_index i
    join pg_class c on c.oid = i.indrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and not i.indisprimary
      and not exists (select 1 from pg_constraint con where con.conindid = i.indexrelid)
    order by n.nspname, c.relname
  `);

  const functions = orderFunctions(await query(`
    select n.nspname as schema, p.proname as name, pg_get_functiondef(p.oid) || ';' as ddl
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
    order by n.nspname, p.proname, p.oid
  `));

  const views = await ddl(`
    select format('create view %I.%I as %s;', n.nspname, c.relname, pg_get_viewdef(c.oid, true)) as ddl
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind = 'v'
    order by n.nspname, c.relname
  `);

  const triggers = await ddl(`
    select pg_get_triggerdef(t.oid, true) || ';' as ddl
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not t.tgisinternal
      and (
        n.nspname in ('public', 'private')
        or (
          n.nspname = 'auth'
          and pg_get_functiondef(t.tgfoid) ilike '%private.%'
        )
      )
    order by n.nspname, c.relname, t.tgname
  `);

  const rls = await ddl(`
    select format(
      'alter table %I.%I enable row level security;%s',
      n.nspname,
      c.relname,
      case when c.relforcerowsecurity then format(' alter table %I.%I force row level security;', n.nspname, c.relname) else '' end
    ) as ddl
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind = 'r'
      and c.relrowsecurity
    order by n.nspname, c.relname
  `);

  const policies = await ddl(`
    select format(
      'create policy %I on %I.%I as %s for %s to %s%s%s;',
      pol.policyname,
      pol.schemaname,
      pol.tablename,
      case when pol.permissive = 'PERMISSIVE' then 'permissive' else 'restrictive' end,
      lower(pol.cmd),
      coalesce((select string_agg(quote_ident(role_name), ', ') from unnest(pol.roles) as role_name), 'public'),
      case when pol.qual is null then '' else format(' using (%s)', pol.qual) end,
      case when pol.with_check is null then '' else format(' with check (%s)', pol.with_check) end
    ) as ddl
    from pg_policies pol
    where pol.schemaname in ('public', 'private')
    order by pol.schemaname, pol.tablename, pol.policyname
  `);

  const grants = await ddl(`
    select format(
      'grant %s on table %I.%I to %I;',
      g.privilege_type,
      g.table_schema,
      g.table_name,
      g.grantee
    ) as ddl
    from information_schema.role_table_grants g
    where g.table_schema in ('public', 'private')
      and g.grantee in ('anon', 'authenticated', 'service_role')
    order by g.table_schema, g.table_name, g.grantee, g.privilege_type
  `);

  const functionGrants = await ddl(`
    select format(
      'grant execute on function %s to %I;',
      p.oid::regprocedure,
      r.rolname
    ) as ddl
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as x
    join pg_roles r on r.oid = x.grantee
    where n.nspname in ('public', 'private')
      and r.rolname in ('anon', 'authenticated', 'service_role', 'public')
    order by n.nspname, p.proname, r.rolname
  `);

  const sql = [
    `-- baseline-through: ${through}`,
    "-- Esquema sin datos para la base local. No aplicar este archivo en producción.",
    "create schema if not exists private;",
    "grant usage on schema public to postgres, anon, authenticated, service_role;",
    "grant all on schema public to postgres, service_role;",
    "grant usage on schema private to postgres, anon, authenticated, service_role;",
    "grant all on schema private to postgres, service_role;",
    section("extensions", extensions),
    section("enums", enums),
    section("tables", tables),
    section("functions", functions),
    section("constraints", constraints),
    section("indexes", indexes),
    section("views", views),
    section("triggers", triggers),
    section("rls", rls),
    section("policies", policies),
    section("grants", grants),
    section("function grants", functionGrants),
  ].join("\n");

  if (/^COPY /m.test(sql) || /\bFROM stdin;/.test(sql)) {
    throw new Error("El baseline generado tiene datos.");
  }
  fs.writeFileSync(outPath, sql);
  console.log(
    `Baseline en supabase/.baseline.sql. Tablas ${tables.length}, funciones ${functions.length}, triggers ${triggers.length}, policies ${policies.length}.`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
