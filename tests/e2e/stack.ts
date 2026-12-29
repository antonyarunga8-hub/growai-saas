import { execSync, spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { E2E_PORT } from "../env";
import { startPostgres } from "../../scripts/pg";

/**
 * A complete, disposable installation: empty Postgres, a stand-in for the OpenAI API, the worker and the app.
 *   tsx tests/e2e/stack.ts         production build (run `npm run build` first)
 *   tsx tests/e2e/stack.ts --dev   next dev
 * Nothing here talks to a real provider.
 */
const PORT = E2E_PORT, AI_PORT = E2E_PORT + 1, DB_PORT = 54331;
type Schema = { type?: string | string[]; enum?: unknown[]; anyOf?: Schema[]; properties?: Record<string, Schema>; items?: Schema; minimum?: number };
/** The smallest value that satisfies a JSON schema, so every tool gets a well-formed answer. */
function sample(s: Schema, name = "text"): unknown {
  if (s.enum) return s.enum[0];
  if (s.anyOf) return sample(s.anyOf[0], name);
  switch (Array.isArray(s.type) ? s.type[0] : s.type) {
    case "object": return Object.fromEntries(Object.entries(s.properties ?? {}).map(([k, v]) => [k, sample(v, k)]));
    case "array": return [1, 2, 3].map((i) => { const v = sample(s.items ?? {}, name); return typeof v === "string" ? (name.toLowerCase().includes("hashtag") ? `#test${i}` : `${v} ${i}`) : v; });
    case "integer": case "number": return Math.max(s.minimum ?? 0, 7);
    case "boolean": return true;
    default: return `Test ${name.replace(/([A-Z])/g, " $1").toLowerCase()}`;
  }
}
async function main() {
  const { url } = await startPostgres(join(mkdtempSync(join(tmpdir(), "growai-e2e-")), "pg"), DB_PORT, "growai_e2e", false);
  createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)).on("end", () => {
      const body = JSON.parse(raw || "{}");
      const payload = req.url?.includes("moderations") ? { id: "m", model: "test", results: [{ flagged: false }] }
        : { id: "c", object: "chat.completion", model: "gpt-4o-mini-test", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(sample(body.response_format.json_schema.schema)) } }], usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } };
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(payload));
    });
  }).listen(AI_PORT);
  const origin = `http://localhost:${PORT}`;
  const env: NodeJS.ProcessEnv = {
    ...process.env, DATABASE_URL: url, DIRECT_URL: url, NEXTAUTH_URL: origin, NEXT_PUBLIC_APP_URL: origin, PORT: String(PORT), HOSTNAME: process.env.E2E_HOST ?? "localhost",
    NEXTAUTH_SECRET: "e2e-only-secret-e2e-only-secret", ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"), CRON_SECRET: "e2e-only-cron", STORAGE_DIR: mkdtempSync(join(tmpdir(), "growai-media-")),
    OPENAI_API_KEY: "e2e-only", OPENAI_BASE_URL: `http://localhost:${AI_PORT}/v1`,
    // Never inherit real credentials from the machine running the tests.
    ...Object.fromEntries(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "RESEND_API_KEY", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "S3_BUCKET", "YOUTUBE_API_KEY"].map((k) => [k, ""])),
  };
  execSync("npx prisma migrate deploy", { stdio: "inherit", env });
  const children: ChildProcess[] = [];
  const run = (args: string[], extra = {}) => children.push(spawn(process.execPath, args, { stdio: "inherit", env: { ...env, ...extra } }));
  if (process.argv.includes("--dev")) run(["node_modules/next/dist/bin/next", "dev", "-p", String(PORT)]);
  else {
    // The same artifact the container runs.
    cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
    if (existsSync("public")) cpSync("public", ".next/standalone/public", { recursive: true });
    run([".next/standalone/server.js"], { NODE_ENV: "production" });
  }
  run(["node_modules/tsx/dist/cli.mjs", "scripts/worker.ts"]);
  const stop = () => { for (const c of children) c.kill(); process.exit(0); };
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
}
main().catch((e) => { console.error(e); process.exit(1); });
