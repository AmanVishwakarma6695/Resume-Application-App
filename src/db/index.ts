import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env";
import * as schema from "./schema";

type DB = NodePgDatabase<typeof schema>;

// Reuse one pool per server instance (and across hot reloads in dev) so
// serverless hosts don't exhaust Postgres connections.
const globalForDb = globalThis as unknown as { __pool?: Pool; __db?: DB };

function createDb(): DB {
  const pool =
    globalForDb.__pool ??
    new Pool({
      connectionString: env().DATABASE_URL,
      max: env().NODE_ENV === "production" ? 5 : 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
  globalForDb.__pool = pool;
  return drizzle(pool, { schema, casing: "snake_case" });
}

export const db: DB = new Proxy({} as DB, {
  get(_t, prop) {
    globalForDb.__db ??= createDb();
    const target = globalForDb.__db;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export { schema };
