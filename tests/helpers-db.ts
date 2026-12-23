import { PGlite } from "@electric-sql/pglite";
import type { SqlClient } from "@/lib/db/sql";
import { createMemoryStores } from "@/lib/store/memory";
import { createPgStores } from "@/lib/store/postgres";
import type { Stores } from "@/lib/store/types";

/** Real Postgres (WASM build) running the production SQL. */
export async function pgliteSql(): Promise<SqlClient> {
  const db = new PGlite();
  await db.waitReady;
  return { query: async (t, p) => ({ rows: (await db.query(t, p)).rows as never[] }) };
}

export async function pgStores(sql?: SqlClient): Promise<Stores> {
  return createPgStores(sql ?? (await pgliteSql()));
}

export const storeFactories: [string, () => Promise<Stores>][] = [
  ["memory", async () => createMemoryStores()],
  ["postgres (PGlite)", () => pgStores()],
];
