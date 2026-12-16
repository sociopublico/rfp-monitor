const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const root = path.join(__dirname, "..");
const projectRef = "wcblurhmsiicxtcmzwkn";
const local = { host: "127.0.0.1", port: 54322, user: "postgres", password: "postgres", database: "postgres" };

const tables = [
  "rms_services",
  "rms_tags",
  "rms_institutions",
  "rms_areas",
  "rms_contacts",
  "rms_interactions",
  "rms_interaction_contacts",
  "rms_proposals",
  "rms_proposal_contacts",
  "rms_proposal_services",
  "rms_followups",
  "rms_rfp_sources",
  "rms_rfp_findings",
  "rms_taggings",
  "rms_documents",
];

const userColumns = {
  rms_contacts: ["contact_owner_user_id", "created_by", "updated_by"],
  rms_documents: ["linked_by"],
  rms_followups: ["assigned_to", "created_by", "updated_by"],
  rms_institutions: ["created_by", "owner_user_id", "updated_by"],
  rms_interactions: ["created_by", "updated_by"],
  rms_proposal_services: ["created_by"],
  rms_proposals: ["created_by", "owner_user_id", "updated_by"],
  rms_rfp_findings: ["created_by", "updated_by"],
  rms_rfp_sources: ["created_by", "updated_by"],
  rms_services: ["created_by", "updated_by"],
  rms_taggings: ["created_by"],
  rms_tags: ["created_by", "updated_by"],
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

function asAdmin(sql) {
  execFileSync(
    "docker",
    ["exec", "supabase_db_rfp-monitor", "psql", "-U", "supabase_admin", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { stdio: "inherit" },
  );
}

function tokens() {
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
  if (!found.length) fail("Falta SUPABASE_ACCESS_TOKEN en el entorno o en rms/.env.local");
  return found;
}

async function remote(sql) {
  const trimmed = sql.trim().toLowerCase();
  if (!trimmed.startsWith("select") && !trimmed.startsWith("with")) fail("La lectura de producción solo admite SELECT");
  let last = "";
  for (const accessToken of tokens()) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql }),
    });
    const text = await response.text();
    if (response.ok) {
      const data = JSON.parse(text);
      if (Array.isArray(data)) return data;
      if (data == null) return [];
      return [data];
    }
    last = text;
    if (response.status !== 401) break;
  }
  fail(last);
}

function quoteIdent(name) {
  return `"${name.replaceAll('"', '""')}"`;
}

function asArray(value) {
  if (value == null || Array.isArray(value)) return value;
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text.startsWith("{") || !text.endsWith("}")) return value;
  if (text === "{}") return [];
  return text
    .slice(1, -1)
    .split(",")
    .map((item) => item.trim().replace(/^"(.*)"$/, "$1"));
}

async function fetchAll(table, columns) {
  const list = columns.map(quoteIdent).join(", ");
  const rows = [];
  const page = 200;
  for (let offset = 0; ; offset += page) {
    const batch = await remote(
      `select ${list} from public.${quoteIdent(table)} order by 1 limit ${page} offset ${offset}`,
    );
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return rows;
}

async function insertRows(client, table, columns, rows, arrays) {
  const size = 40;
  for (let start = 0; start < rows.length; start += size) {
    const chunk = rows.slice(start, start + size);
    const values = [];
    const tuples = chunk.map((row, rowIndex) => {
      const placeholders = columns.map((column, columnIndex) => {
        values.push(arrays.has(column) ? asArray(row[column]) : row[column]);
        return `$${rowIndex * columns.length + columnIndex + 1}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    await client.query(
      `insert into public.${quoteIdent(table)} (${columns.map(quoteIdent).join(", ")}) values ${tuples.join(", ")}`,
      values,
    );
  }
}

async function main() {
  if (local.host !== "127.0.0.1" || local.port !== 54322) fail("La copia solo escribe en 127.0.0.1:54322");
  const client = new Client(local);
  await client.connect();
  const role = await client.query(
    "select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'supabase_admin')",
  );
  const names = new Set(role.rows.map((row) => row.rolname));
  if (["anon", "authenticated", "service_role", "supabase_admin"].some((name) => !names.has(name))) {
    fail("127.0.0.1:54322 no es el Supabase local. No se copia nada.");
  }

  const meta = await client.query(`
    select table_name, column_name, udt_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = any($1::text[])
      and is_generated = 'NEVER'
    order by table_name, ordinal_position
  `, [tables]);
  const columnsByTable = new Map();
  const arraysByTable = new Map();
  for (const row of meta.rows) {
    if (!columnsByTable.has(row.table_name)) {
      columnsByTable.set(row.table_name, []);
      arraysByTable.set(row.table_name, new Set());
    }
    columnsByTable.get(row.table_name).push(row.column_name);
    if (row.udt_name.startsWith("_")) arraysByTable.get(row.table_name).add(row.column_name);
  }

  const idQuery = Object.entries(userColumns)
    .flatMap(([table, columns]) => columns.map((column) => `select ${quoteIdent(column)} as id from public.${quoteIdent(table)} where ${quoteIdent(column)} is not null`))
    .concat(["select user_id as id from public.module_grants where module_key = 'rms'"])
    .join(" union ");
  const users = await remote(`
    with ids as (${idQuery})
    select u.id::text as id, u.email
    from auth.users u
    join ids on ids.id = u.id
  `);
  const profiles = await remote(`
    with ids as (${idQuery})
    select p.id::text as id, p.email, p.app_role::text as app_role, p.created_at, p.updated_at
    from public.profiles p
    join ids on ids.id = p.id
  `);

  const localUsers = await client.query("select id::text as id, lower(email) as email from auth.users where email is not null");
  const localByEmail = new Map(localUsers.rows.map((row) => [row.email, row.id]));
  const idMap = new Map();
  const toCreate = [];
  for (const user of users) {
    const email = user.email ? user.email.toLowerCase() : null;
    const existing = email ? localByEmail.get(email) : null;
    if (existing) idMap.set(user.id, existing);
    else {
      idMap.set(user.id, user.id);
      toCreate.push(user);
    }
  }

  const instance = await client.query("select instance_id from auth.users where instance_id is not null limit 1");
  const instanceId = instance.rows[0]?.instance_id ?? null;

  asAdmin("alter role postgres superuser");
  let failed = false;
  try {
    await client.query("begin");
    await client.query("alter table auth.users disable trigger user");
    for (const table of tables) await client.query(`alter table public.${quoteIdent(table)} disable trigger user`);
    await client.query("alter table public.profiles disable trigger user");
    await client.query(`truncate ${tables.map((table) => `public.${quoteIdent(table)}`).join(", ")}`);

    for (const user of toCreate) {
      await client.query(
        `insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
         values ($1, $2, 'authenticated', 'authenticated', $3, now(), '{"provider":"email","providers":["email"]}', '{}', now(), now())
         on conflict (id) do nothing`,
        [instanceId, user.id, user.email],
      );
    }

    for (const profile of profiles) {
      const id = idMap.get(profile.id) ?? profile.id;
      await client.query(
        `insert into public.profiles (id, email, app_role, created_at, updated_at)
         values ($1, $2, $3::public.app_role, coalesce($4, now()), coalesce($5, now()))
         on conflict (id) do update set email = excluded.email, app_role = excluded.app_role`,
        [id, profile.email, profile.app_role, profile.created_at, profile.updated_at],
      );
    }

    for (const table of tables) {
      const columns = columnsByTable.get(table);
      const rows = await fetchAll(table, columns);
      for (const row of rows) {
        for (const column of userColumns[table] ?? []) {
          if (row[column] && idMap.has(row[column])) row[column] = idMap.get(row[column]);
        }
      }
      await insertRows(client, table, columns, rows, arraysByTable.get(table));
      console.log(`${table}: ${rows.length}`);
    }

    for (const table of tables) await client.query(`alter table public.${quoteIdent(table)} enable trigger user`);
    await client.query("alter table public.profiles enable trigger user");
    await client.query("alter table auth.users enable trigger user");
    await client.query("commit");
  } catch (error) {
    failed = true;
    await client.query("rollback");
    console.error(error.message);
  } finally {
    asAdmin("alter role postgres nosuperuser");
  }
  if (failed) fail("La copia se revirtió.");
  console.log(`Usuarios copiados: ${toCreate.length}. Cuentas ya locales reutilizadas: ${users.length - toCreate.length}.`);
  await client.end();
}

main().catch((error) => fail(error.message));
