import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { sha256 } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { ApiError } from "@/lib/errors";
import { clientIp, readLimited } from "@/lib/http";
import { emitEvent } from "@/lib/automation/events";

const text = (max: number) => z.string().trim().max(max).optional();
const body = z.object({ event: text(100), name: text(300), email: text(320), message: text(2000) });
const answer = (status: number, message: string) => NextResponse.json(status < 300 ? { ok: true } : { error: message }, { status });

/** Other software calls this address to start automations. The token in the address is the credential, so it is never logged. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    await rateLimit(`hooks:${clientIp(req)}`, 120, 60);
    const e = await prisma.webhookEndpoint.findUnique({ where: { tokenHash: sha256((await params).token), workspace: ACTIVE_WORKSPACE } });
    if (!e?.enabled) return answer(404, "Unknown address");
    await rateLimit(`hook:${e.id}`, 60, 60);
    const raw = (await readLimited(req, 65_536)).toString("utf8");
    let json: unknown;
    try { json = JSON.parse(raw); } catch { return answer(400, "Send JSON"); }
    const parsed = body.safeParse(json);
    if (!parsed.success) return answer(400, "event, name, email and message must be text");
    const key = req.headers.get("idempotency-key")?.slice(0, 200) ?? randomUUID();
    await prisma.webhookEndpoint.update({ where: { id: e.id }, data: { lastUsedAt: new Date() } });
    await emitEvent(e.workspaceId, "webhook.received", `hook:${e.id}:${key}`, { ...parsed.data, source: e.name });
    return answer(202, "");
  } catch (e) {
    if (e instanceof ApiError) return answer(e.status, e.message);
    console.error(JSON.stringify({ level: "error", scope: "hook", message: (e as Error).message }));
    return answer(500, "Something went wrong on our side");
  }
}
