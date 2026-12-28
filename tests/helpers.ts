import { NextRequest } from "next/server";
import type { Plan, WorkspaceRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createWorkspace } from "@/lib/workspaces";
import { issueTokens } from "@/lib/tokens";

let n = 0;
export async function makeUser(plan: Plan = "PRO") {
  const id = `${Date.now().toString(36)}${n++}`;
  const user = await prisma.user.create({ data: { email: `u${id}@example.test`, name: `User ${id}`, plan } });
  const workspace = await createWorkspace(user.id, `WS ${id}`);
  return { user, workspace, token: (await issueTokens(user.id)).accessToken };
}
export type Actor = Awaited<ReturnType<typeof makeUser>>;
export async function join(workspaceId: string, role: WorkspaceRole) {
  const a = await makeUser("FREE");
  await prisma.membership.create({ data: { workspaceId, userId: a.user.id, role } });
  return { ...a, ws: workspaceId };
}

type Handler = (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
interface Call { as?: { token: string; ws?: string }; ws?: string; body?: unknown; params?: Record<string, string>; query?: string; headers?: Record<string, string>; form?: FormData | Uint8Array<ArrayBuffer> }
/** Calls a route handler exactly as Next.js does. */
export async function call(handler: Handler, method: string, { as, ws, body, params = {}, query = "", headers = {}, form }: Call = {}) {
  const h = new Headers({ "user-agent": "Mozilla/5.0 test", ...headers });
  if (as) h.set("authorization", `Bearer ${as.token}`);
  if (ws ?? as?.ws) h.set("x-workspace-id", (ws ?? as?.ws)!);
  if (body !== undefined) h.set("content-type", "application/json");
  const req = new NextRequest(`http://localhost:3000/api/test${query}`, { method, headers: h, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const res = await handler(req, { params: Promise.resolve(params) });
  const text = await res.clone().text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, data, res };
}
export const inHours = (h: number) => new Date(Date.now() + h * 3_600_000);
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
