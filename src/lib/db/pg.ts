import { Pool } from "pg";
import type { SqlClient } from "./sql";

/**
 * Production client. DATABASE_URL works with Neon, Supabase or any Postgres;
 * use the provider's pooled connection string on serverless. Server-only.
 */
export function createPgClient(connectionString: string): SqlClient {
  const pool = new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX) || 3, // serverless: keep per-instance connections low
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });
  // Hosted Postgres (Neon, Supabase) closes idle connections. Without a listener an
  // idle-client error is an unhandled 'error' event that can crash the process.
  pool.on("error", (err) => console.error("pg pool idle client error:", err.message));
  return {
    query: async (text, params) => {
      const res = await pool.query(text, params as unknown[] | undefined);
      return { rows: res.rows as never[] };
    },
  };
}
