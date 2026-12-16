const fs = require("fs");
const net = require("net");
const path = require("path");
const { Client } = require("pg");

const HOST = "127.0.0.1";
const PORT = 54322;
const USER = "postgres";
const PASSWORD = "postgres";
const DATABASE = "postgres";

const root = path.join(__dirname, "..");
const baselinePath = path.join(root, "supabase", ".baseline.sql");
const migrationsDir = path.join(root, "migrations");
const seedPath = path.join(root, "supabase", "seed.sql");

const PREPARE_SQL = `
do $$
declare
  r record;
begin
  for r in
    select n.nspname as schema_name, c.relname as table_name, t.tgname as trigger_name
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not t.tgisinternal
      and n.nspname = 'auth'
      and pg_get_functiondef(t.tgfoid) ilike '%private.%'
  loop
    execute format('drop trigger if exists %I on %I.%I', r.trigger_name, r.schema_name, r.table_name);
  end loop;
end $$;

drop schema if exists public cascade;
drop schema if exists private cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function assertTarget() {
  if (HOST !== "127.0.0.1" || PORT !== 54322) {
    fail("reset-local-db solo corre contra 127.0.0.1:54322");
  }
  const remoteArg = process.argv.some((arg) => arg === "--remote" || /supabase\.co/i.test(arg));
  if (remoteArg) {
    fail("reset-local-db no acepta un destino remoto");
  }
}

function portOpen() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port: PORT });
    const done = (open) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(open);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

function readBaseline() {
  if (!fs.existsSync(baselinePath)) {
    fail("Falta supabase/.baseline.sql. El dump de esquema está en AGENTS.md, sección Base local.");
  }
  const sql = fs.readFileSync(baselinePath, "utf8");
  const firstLine = sql.split(/\r?\n/, 1)[0];
  const marker = firstLine.match(/^-- baseline-through:\s*(\d{14})\s*$/);
  if (!marker) {
    fail("La primera línea de supabase/.baseline.sql tiene que ser -- baseline-through: YYYYMMDDHHMMSS");
  }
  if (/^COPY /m.test(sql) || /\bFROM stdin;/.test(sql)) {
    fail("supabase/.baseline.sql tiene datos. El dump tiene que ser solo el esquema.");
  }
  const kept = [];
  for (const line of sql.split(/\r?\n/)) {
    if (line.startsWith("\\")) continue;
    kept.push(line);
  }
  return { through: marker[1], sql: kept.join("\n") };
}

function migrationUp(filePath) {
  const sql = fs.readFileSync(filePath, "utf8");
  const upAt = sql.search(/^-- migrate: up\s*$/m);
  if (upAt === -1) fail(`${path.basename(filePath)} no tiene -- migrate: up`);
  const downAt = sql.search(/^-- migrate: down\b/m);
  const start = sql.indexOf("\n", upAt) + 1;
  const end = downAt === -1 ? sql.length : downAt;
  const up = sql.slice(start, end).trim();
  if (!up) fail(`${path.basename(filePath)} tiene el up vacío`);
  return up;
}

function laterMigrations(through) {
  return fs
    .readdirSync(migrationsDir)
    .filter((name) => /^\d{14}_.+\.sql$/.test(name))
    .sort()
    .filter((name) => name.slice(0, 14) > through)
    .map((name) => ({
      name,
      sql: migrationUp(path.join(migrationsDir, name)),
    }));
}

async function apply(client, label, sql) {
  try {
    await client.query(sql);
  } catch (error) {
    fail(`${label}: ${error.message}`);
  }
}

async function assertLocalSupabase(client) {
  const { rows } = await client.query(
    "select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'supabase_admin')",
  );
  const names = new Set(rows.map((row) => row.rolname));
  const expected = ["anon", "authenticated", "service_role", "supabase_admin"];
  if (expected.some((name) => !names.has(name))) {
    fail("127.0.0.1:54322 no es el Supabase local. No se borra nada.");
  }
}

async function main() {
  assertTarget();
  const baseline = readBaseline();
  const migrations = laterMigrations(baseline.through);
  if (!(await portOpen())) {
    fail("No hay nada escuchando en 127.0.0.1:54322. Corré npx supabase start.");
  }

  const client = new Client({
    host: HOST,
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: DATABASE,
  });
  await client.connect();
  try {
    await assertLocalSupabase(client);
    console.log(`Baseline hasta ${baseline.through}. Migraciones posteriores: ${migrations.length}.`);
    await apply(client, "preparar", PREPARE_SQL);
    await apply(client, "baseline", baseline.sql);
    for (const migration of migrations) {
      await apply(client, migration.name, migration.sql);
    }
    await apply(client, "seed", fs.readFileSync(seedPath, "utf8"));
  } finally {
    await client.end();
  }
  console.log("Base local lista.");
}

main().catch((error) => fail(error.message));
