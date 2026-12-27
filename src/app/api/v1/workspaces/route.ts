import { z } from "zod";
import { NextResponse } from "next/server";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createWorkspace } from "@/lib/workspaces";
import { ApiError } from "@/lib/errors";
import { PLAN_LIMITS } from "@/lib/plans";
import { WORKSPACE_COOKIE } from "@/lib/context";

export const POST = route({ body: z.strictObject({ name: z.string().trim().min(1).max(80) }) }, async ({ ctx, body }) => {
  const limit = PLAN_LIMITS[ctx.user.plan].workspaces;
  if ((await prisma.workspace.count({ where: { ownerId: ctx.user.id } })) >= limit) throw new ApiError(402, `Your plan includes ${limit} ${limit === 1 ? "workspace" : "workspaces"}. Upgrade to add more.`, "plan_limit");
  return createWorkspace(ctx.user.id, body.name);
});
/** Switches the active workspace for this browser. */
export const PUT = route({ body: z.strictObject({ id: z.string().max(60) }) }, async ({ ctx, body }) => {
  const member = await prisma.membership.findUnique({ where: { workspaceId_userId: { workspaceId: body.id, userId: ctx.user.id } } });
  if (!member) throw new ApiError(403, "You are not a member of that workspace", "forbidden");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(WORKSPACE_COOKIE, body.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 31_536_000 });
  return res;
});
