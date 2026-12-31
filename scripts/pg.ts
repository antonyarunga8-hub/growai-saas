import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

/** Real PostgreSQL from an npm package, so development and tests need no Docker or system install. */
export async function startPostgres(dir: string, port: number, database: string, persistent = true) {
  const databaseDir = resolve(dir);
  const pg = new EmbeddedPostgres({
    databaseDir, port, user: "postgres", password: "postgres", persistent,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: (m) => process.env.PG_DEBUG && console.log(String(m)), onError: (m) => process.env.PG_DEBUG && console.error(m),
  });
  if (!existsSync(resolve(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  try { await pg.createDatabase(database); } catch { /* already exists */ }
  return { pg, url: `postgresql://postgres:postgres@localhost:${port}/${database}` };
}
