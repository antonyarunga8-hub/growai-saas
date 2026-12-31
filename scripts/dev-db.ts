import { execSync } from "node:child_process";
import { startPostgres } from "./pg";

async function main() {
  const { pg, url } = await startPostgres(".data/pg", 54329, "growai");
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url } });
  console.log(`\nPostgres ready: ${url}\nPut it in .env as DATABASE_URL and DIRECT_URL. Ctrl+C stops it.`);
  const stop = async () => { await pg.stop().catch(() => {}); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  setInterval(() => {}, 1 << 30);
}
main().catch((e) => { console.error(e); process.exit(1); });
