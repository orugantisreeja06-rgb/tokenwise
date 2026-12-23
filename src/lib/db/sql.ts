/** The only thing the stores need from a database. `pg.Pool` and PGlite both satisfy it. */
export interface SqlClient {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

/**
 * Idempotent schema (also kept as docs in db/schema.sql). Run once per process
 * on first use. Ids are random text, never sequential, so reports cannot be
 * enumerated.
 */
export const SCHEMA_STATEMENTS: readonly string[] = [
  `create table if not exists reports (
     id         text primary key,
     workload   jsonb not null,
     as_of      text not null,
     created_at bigint not null
   )`,
  `create table if not exists leads (
     id         bigserial primary key,
     report_id  text not null references reports(id) on delete cascade,
     email      text not null,
     company    text,
     role       text,
     spend_band text,
     intent     text not null,
     created_at bigint not null,
     unique (report_id, email, intent)
   )`,
  `create table if not exists rate_limits (
     key        text primary key,
     count      integer not null,
     expires_at bigint not null
   )`,
  `create table if not exists daily_spend (
     day text primary key,
     usd double precision not null
   )`,
];

let migrated = new WeakSet<object>();

export async function ensureSchema(sql: SqlClient): Promise<void> {
  if (migrated.has(sql)) return;
  for (const stmt of SCHEMA_STATEMENTS) await sql.query(stmt);
  migrated.add(sql);
}

/** Test helper: forget which clients were migrated. */
export function resetMigrationCache(): void {
  migrated = new WeakSet();
}
