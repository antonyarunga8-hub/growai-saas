import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
/** For load balancers. Not ready until the database has the migrations this build expects. Diagnostics are in the admin console. */
export async function GET() {
  try {
    const expected = process.env.LATEST_MIGRATION; // set by next.config.ts
    const rows = await prisma.$queryRaw<unknown[]>`SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = ${expected ?? ""} AND "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL`;
    if (expected && !rows.length) return NextResponse.json({ status: "migrating" }, { status: 503 });
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
