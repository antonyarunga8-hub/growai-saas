import { z } from "zod";
import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { DAY } from "@/lib/dates";
import { ACTIONS, ROLES, type AgentAction } from "@/lib/ai/team";
import { assign } from "@/lib/ai/team-work";

const PROGRESS = ["queued", "working", "applying"];
export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const workspaceId = ctx.workspace.id, { take, skip } = pageArgs(query, 50);
  const role = query.get("role"), status = query.get("status");
  const where = { workspaceId, ...(role && { role }), ...(status && { status }) };
  const [settings, recent, items, total, usage] = await Promise.all([
    prisma.agentSetting.findMany({ where: { workspaceId } }),
    prisma.agentTask.findMany({ where: { workspaceId, createdAt: { gte: new Date(Date.now() - 30 * DAY) } }, select: { role: true, status: true, actions: true } }),
    prisma.agentTask.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, select: { id: true, role: true, capability: true, title: true, status: true, error: true, createdAt: true, finishedAt: true, parentId: true, actions: true } }),
    prisma.agentTask.count({ where }),
    prisma.aiUsage.groupBy({ by: ["feature"], where: { workspaceId, feature: { startsWith: "team-" }, status: "success", createdAt: { gte: new Date(Date.now() - 30 * DAY) } }, _count: true }),
  ]);
  return {
    roles: ROLES.map((r) => {
      const mine = recent.filter((t) => t.role === r.key), actions = mine.flatMap((t) => t.actions as unknown as AgentAction[]), s = settings.find((x) => x.role === r.key);
      const count = (...st: string[]) => mine.filter((t) => st.includes(t.status)).length, did = (st: string) => actions.filter((a) => a.status === st).length;
      return { ...r, enabled: s?.enabled ?? true, autonomy: s?.autonomy ?? "ask", instructions: s?.instructions ?? "",
        can: [...new Set(r.capabilities.flatMap((c) => c.actions))].map((a) => ({ type: a, label: ACTIONS[a].label, consequential: ACTIONS[a].consequential })),
        last30Days: { assignments: mine.length, inProgress: count(...PROGRESS), awaitingApproval: count("awaiting_approval"), completed: count("completed"), failed: count("failed"), proposed: actions.length, applied: did("done"), declined: did("declined"), actionsFailed: did("failed"), aiRuns: usage.find((u) => u.feature === `team-${r.key}`)?._count ?? 0 } };
    }),
    items: items.map(({ actions, ...t }) => ({ ...t, counts: { proposed: (actions as unknown as AgentAction[]).filter((a) => a.status === "proposed").length, done: (actions as unknown as AgentAction[]).filter((a) => a.status === "done").length } })), total,
  };
});
export const POST = route({ can: "write", rate: [30, 600], body: z.strictObject({ role: z.string().max(40), capability: z.string().max(40), assignment: z.string().trim().max(2000).optional(), quarterId: z.string().max(60).optional(), week: z.number().int().min(0).max(12).optional() }) }, ({ ctx, body }) => assign(ctx, body));
