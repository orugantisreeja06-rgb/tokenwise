import type { SqlClient } from "@/lib/db/sql";
import { ensureSchema } from "@/lib/db/sql";
import { workloadSchema } from "@/lib/schemas/workload";
import type { Stores } from "./types";

export function createPgStores(sql: SqlClient): Stores {
  const ready = () => ensureSchema(sql);

  return {
    durable: true,

    reports: {
      async create(r) {
        await ready();
        await sql.query(
          "insert into reports (id, workload, as_of, created_at) values ($1, $2::jsonb, $3, $4)",
          [r.id, JSON.stringify(r.workload), r.asOf, r.createdAt],
        );
      },
      async get(id) {
        await ready();
        const { rows } = await sql.query<{
          id: string;
          workload: unknown;
          as_of: string;
          created_at: string | number;
        }>("select id, workload, as_of, created_at from reports where id = $1", [id]);
        const row = rows[0];
        if (!row) return null;
        // Never trust stored JSON blindly: re-validate before it reaches the engine.
        const raw = typeof row.workload === "string" ? JSON.parse(row.workload) : row.workload;
        const parsed = workloadSchema.safeParse(raw);
        if (!parsed.success) return null;
        return {
          id: row.id,
          workload: parsed.data,
          asOf: row.as_of,
          createdAt: Number(row.created_at),
        };
      },
    },

    leads: {
      async add(l) {
        await ready();
        const { rows } = await sql.query(
          `insert into leads (report_id, email, company, role, spend_band, intent, created_at)
           values ($1, $2, $3, $4, $5, $6, $7)
           on conflict (report_id, email, intent) do nothing
           returning id`,
          [l.reportId, l.email, l.company, l.role, l.spendBand, l.intent, l.createdAt],
        );
        return rows.length > 0 ? "created" : "duplicate";
      },
    },

    limits: {
      async hit(key, windowMs, now) {
        await ready();
        const windowIndex = Math.floor(now / windowMs);
        const expires = (windowIndex + 2) * windowMs;
        const { rows } = await sql.query<{ count: number }>(
          `insert into rate_limits (key, count, expires_at) values ($1, 1, $2)
           on conflict (key) do update set count = rate_limits.count + 1
           returning count`,
          [`${key}:${windowIndex}`, expires],
        );
        const count = Number(rows[0]?.count ?? 1);
        // Housekeeping only when a new window row was created: bounded cost.
        if (count === 1) await sql.query("delete from rate_limits where expires_at < $1", [now]);
        return count;
      },
      async reserveSpend(day, usd, capUsd) {
        await ready();
        if (usd > capUsd) return false;
        // The WHERE clause makes check-and-add one atomic statement, so
        // concurrent serverless instances cannot overshoot the cap together.
        const { rows } = await sql.query(
          `insert into daily_spend (day, usd) values ($1, $2)
           on conflict (day) do update set usd = daily_spend.usd + excluded.usd
           where daily_spend.usd + excluded.usd <= $3
           returning usd`,
          [day, usd, capUsd],
        );
        return rows.length > 0;
      },
    },
  };
}
