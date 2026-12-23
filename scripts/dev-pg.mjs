// Local Postgres for development/testing without installing anything.
// This server accepts ONE connection at a time, so also set DATABASE_POOL_MAX=1.
//   node scripts/dev-pg.mjs   (listens on 127.0.0.1:5433, data in memory)
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const db = await PGlite.create();
const server = new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1" });
await server.start();
console.log("PGlite listening on 127.0.0.1:5433");
