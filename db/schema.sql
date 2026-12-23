-- Mirrors src/lib/db/sql.ts (SCHEMA_STATEMENTS). The app applies this automatically on first use.
create table if not exists reports (
  id text primary key, workload jsonb not null, as_of text not null, created_at bigint not null);
create table if not exists leads (
  id bigserial primary key,
  report_id text not null references reports(id) on delete cascade,
  email text not null, company text, role text, spend_band text,
  intent text not null, created_at bigint not null,
  unique (report_id, email, intent));
create table if not exists rate_limits (
  key text primary key, count integer not null, expires_at bigint not null);
create table if not exists daily_spend (day text primary key, usd double precision not null);
