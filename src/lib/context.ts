import type { NextRequest } from "next/server";
import type { User, Workspace } from "@prisma/client";
import { getToken } from "next-auth/jwt";
import { prisma } from "./prisma";
import { sha256 } from "./crypto";
import { ApiError, forbidden } from "./errors";
import { can, type Action, type Role } from "./permissions";
import { PLAN_LIMITS, type PlanId, type PlanLimits } from "./plans";
import { createWorkspace } from "./workspaces";

export const WORKSPACE_COOKIE = "growai_ws";

export interface Ctx {
  user: User;
  workspace: Workspace;
  role: Role;
  /** Plan of the workspace owner: the subscriber, not whichever member is signed in. */
  plan: PlanId;
  limits: PlanLimits;
  via: "cookie" | "token" | "api_key";
}

export const requireCan = (ctx: Ctx, action: Action) => {
  if (!can(ctx.role, action)) throw forbidden();
};

export async function resolveUser(req: NextRequest): Promise<{ user: User; via: Ctx["via"]; workspaceId?: string } | null> {
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (bearer) {
    const token = await prisma.apiToken.findUnique({ where: { tokenHash: sha256(bearer) }, include: { user: true } });
    if (!token || token.revokedAt || token.kind === "refresh" || (token.expiresAt && token.expiresAt < new Date()) || token.user.suspendedAt) return null;
    if (!token.lastUsedAt || Date.now() - token.lastUsedAt.getTime() > 60_000) {
      await prisma.apiToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } });
    }
    return { user: token.user, via: token.kind === "api_key" ? "api_key" : "token", workspaceId: token.workspaceId ?? undefined };
  }
  const jwt = await getToken({ req });
  const user = jwt?.uid ? await prisma.user.findUnique({ where: { id: jwt.uid } }) : null;
  return user && !user.suspendedAt && user.sessionVersion === jwt?.sv ? { user, via: "cookie" } : null;
}

/** For anything a workspace shows or does without its owner present. Suspending the owner takes it all offline. */
export const ACTIVE_WORKSPACE = { owner: { suspendedAt: null } };

/** Membership is the only way into a workspace. An explicit id the user is not a member of is refused, never swapped. */
export async function resolveContext(user: User, via: Ctx["via"], requested?: string, strict = false): Promise<Ctx> {
  const include = { workspace: { include: { owner: { select: { plan: true } } } } } as const;
  let membership = requested
    ? await prisma.membership.findUnique({ where: { workspaceId_userId: { workspaceId: requested, userId: user.id } }, include })
    : null;
  if (requested && !membership && strict) throw forbidden("You are not a member of that workspace");
  membership ??= await prisma.membership.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include });
  if (!membership) {
    await createWorkspace(user.id, "My workspace");
    return resolveContext(user, via);
  }
  const { owner, ...workspace } = membership.workspace;
  if (via === "api_key" && !PLAN_LIMITS[owner.plan].apiKeys) throw forbidden("API keys require the Agency plan");
  return { user, workspace, role: membership.role, plan: owner.plan, limits: PLAN_LIMITS[owner.plan], via };
}

export async function requestContext(req: NextRequest): Promise<Ctx> {
  const auth = await resolveUser(req);
  if (!auth) throw new ApiError(401, "Please sign in to continue", "unauthorized");
  const header = req.headers.get("x-workspace-id") ?? undefined;
  if (auth.workspaceId && header && header !== auth.workspaceId) throw forbidden("This API key belongs to another workspace");
  const explicit = auth.workspaceId ?? header;
  return resolveContext(auth.user, auth.via, explicit ?? req.cookies.get(WORKSPACE_COOKIE)?.value, Boolean(explicit));
}
