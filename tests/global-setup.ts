import { execSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startPostgres } from "../scripts/pg";
import { TEST_DB } from "./env";

/**
 * Each run gets a new, empty server in its own temporary folder, so nothing ever has to be reset or
 * dropped. CI may supply an empty database through TEST_DATABASE_URL; it is only migrated forward.
 */
export default async function setup() {
  let stop = async () => {};
  if (!process.env.TEST_DATABASE_URL) {
    const { pg } = await startPostgres(join(mkdtempSync(join(tmpdir(), "growai-test-")), "pg"), 54330, "growai_test", false);
    stop = () => pg.stop();
  }
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, DATABASE_URL: TEST_DB, DIRECT_URL: TEST_DB } });
  return stop;
}
