import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { drain, tick } from "@/lib/jobs/scheduler";

export const maxDuration = 300;
/** For hosts without a long-running worker: call every minute. Vercel Cron sends GET, Cloud Scheduler POST. */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await tick();
  return NextResponse.json({ ran: await drain("cron", 10, Date.now() + 50_000) });
}
export const GET = POST;
