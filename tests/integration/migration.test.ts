import { afterAll, beforeAll, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { TEST_DB } from "../env";
import { prisma } from "@/lib/prisma";

const name = `growai_legacy_${Date.now()}`;
const url = TEST_DB.replace(/\/[^/?]+(\?|$)/, `/${name}$1`);
const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: url };
const run = (cmd: string) => execSync(cmd, { env, stdio: "pipe" });
let db: PrismaClient;

beforeAll(async () => {
  await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  // A database as the original app left it: created by `db push`, with no migration history.
  run("npx prisma db execute --file prisma/migrations/0_init/migration.sql --url " + url);
  const file = join(mkdtempSync(join(tmpdir(), "growai-")), "seed.sql");
  writeFileSync(file, readFileSync("tests/fixtures/legacy.sql"));
  run(`npx prisma db execute --file "${file}" --url ${url}`);
  run("npx prisma migrate resolve --applied 0_init");
  run("npx prisma migrate deploy");
  db = new PrismaClient({ datasourceUrl: url });
});
afterAll(() => db?.$disconnect());

it("gives every existing user a workspace they own", async () => {
  const users = await db.user.findMany({ include: { memberships: true, ownedWorkspaces: true } });
  expect(users).toHaveLength(2);
  for (const u of users) { expect(u.memberships.map((m) => m.role)).toEqual(["OWNER"]); expect(u.ownedWorkspaces).toHaveLength(1); }
  expect(users.find((u) => u.id === "u1")?.plan).toBe("PRO");
});
it("keeps posts, bio pages and links, attached to the right owner", async () => {
  const posts = await db.scheduledPost.findMany({ orderBy: { id: "asc" } });
  expect(posts.map((p) => [p.id, p.status, p.workspaceId])).toEqual([["p1", "published", "ws_u1"], ["p2", "scheduled", "ws_u1"], ["p3", "needs_manual", "ws_u2"]]);
  const bio = await db.bioPage.findUniqueOrThrow({ where: { username: "ada" }, include: { links: true } });
  expect(bio.workspaceId).toBe("ws_u1");
  expect(bio.links).toHaveLength(1);
});
it("keeps legacy generations and copies them into history", async () => {
  expect(await db.caption.count()).toBe(1);
  expect(await db.generation.count({ where: { workspaceId: "ws_u1" } })).toBeGreaterThan(0);
});
