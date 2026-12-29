import type { AgentTask } from "@prisma/client";
import { prisma, json } from "../prisma";
import { ApiError, forbidden, notFound } from "../errors";
import { can } from "../permissions";
import { resolveContext, type Ctx } from "../context";
import { enqueue, PermanentError } from "../jobs/queue";
import { notifyWorkspace } from "../notify";
import { audit } from "../audit";
import { DAY, fromZonedInput, isoDay, utcDay } from "../dates";
import { createRecord, getResource, updateRecord } from "../resources/engine";
import { createPost } from "../publishing";
import { sendReply } from "../inbox";
import type { Platform } from "../platforms";
import { runAi } from "./gateway";
import { gather } from "./team-evidence";
import { ACTIONS, findCapability, findRole, outputSchema, type ActionType, type AgentAction } from "./team";

export interface Assignment { role: string; capability: string; assignment?: string; quarterId?: string; week?: number }
const clamp = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const actionsOf = (t: { actions: unknown }) => t.actions as AgentAction[];

/** Puts work in a role's queue. The worker does it, so it carries on if the page is closed. */
export async function assign(ctx: Ctx, a: Assignment, parentId?: string) {
  const role = findRole(a.role), cap = findCapability(a.role, a.capability);
  if (!role || !cap) throw notFound("Role");
  const setting = await prisma.agentSetting.findUnique({ where: { workspaceId_role: { workspaceId: ctx.workspace.id, role: a.role } } });
  if (setting && !setting.enabled) throw new ApiError(409, `${role.name} is switched off in this workspace`, "disabled");
  if (a.quarterId && !(await prisma.marketingQuarter.findFirst({ where: { id: a.quarterId, workspaceId: ctx.workspace.id } }))) throw notFound("Plan");
  if (cap.scope && !a.quarterId && !(await prisma.marketingQuarter.count({ where: { workspaceId: ctx.workspace.id, status: "active" } }))) throw new ApiError(400, "Create a 90-day plan and make it active first, or choose a plan", "invalid");
  if (await prisma.agentTask.count({ where: { workspaceId: ctx.workspace.id, status: { in: ["queued", "working"] } } }) >= 20) throw new ApiError(429, "The team already has 20 assignments waiting. Let it finish some first.", "busy");
  const task = await prisma.agentTask.create({ data: { workspaceId: ctx.workspace.id, role: a.role, capability: a.capability, title: a.week !== undefined ? `${cap.label}, week ${a.week + 1}` : cap.label, input: json({ assignment: a.assignment?.trim() || undefined, quarterId: a.quarterId, week: a.week }), requestedById: ctx.user.id, parentId } });
  await enqueue("agent_task", { taskId: task.id }, { dedupeKey: `agent:${task.id}`, maxAttempts: 3 });
  return task;
}

/** The person who asked. If they have left or lost their rights, their assignments stop too. */
async function actorFor(t: AgentTask) {
  const user = t.requestedById ? await prisma.user.findUnique({ where: { id: t.requestedById } }) : null;
  if (!user || user.suspendedAt) throw new PermanentError("The person who assigned this no longer has access");
  const ctx = await resolveContext(user, "cookie", t.workspaceId, true).catch(() => { throw new PermanentError("The person who assigned this has left the workspace"); });
  if (!can(ctx.role, "write")) throw new PermanentError("The person who assigned this can no longer make changes");
  return ctx;
}

export async function runAgentTask(taskId: string, lastAttempt: boolean) {
  const { count } = await prisma.agentTask.updateMany({ where: { id: taskId, status: { in: ["queued", "working"] } }, data: { status: "working", error: null } });
  if (!count) return;
  const task = await prisma.agentTask.findUniqueOrThrow({ where: { id: taskId } });
  try {
    const ctx = await actorFor(task);
    const role = findRole(task.role), cap = findCapability(task.role, task.capability);
    if (!role || !cap) throw new PermanentError("This role or skill no longer exists");
    const input = task.input as { assignment?: string; quarterId?: string; week?: number };
    const setting = await prisma.agentSetting.findUnique({ where: { workspaceId_role: { workspaceId: task.workspaceId, role: task.role } } });
    const { data, ids } = await gather(ctx.workspace, cap, input);
    if (cap.key === "fill_briefs" && !ids.briefs?.length) throw new PermanentError("That week has no empty briefs. Lay out the calendar, or choose another week.");
    if (cap.key === "schedule_week" && !ids.content?.length) throw new PermanentError("There is no approved content waiting for a date.");
    if (cap.key === "draft_replies" && !ids.conversations?.length) throw new PermanentError("There are no open conversations GrowAI can reply to.");
    if (cap.key === "review_campaigns" && !ids.campaigns?.length) throw new PermanentError("There are no campaigns to review.");
    const output = await runAi(ctx, {
      feature: `team-${task.role}`, quota: "ai", schema: outputSchema(cap, ids),
      input: { today: isoDay(new Date()), timezone: ctx.workspace.timezone, currency: ctx.workspace.currency, assignment: input.assignment ?? "", standingInstructions: setting?.instructions ?? "", ...data },
      task: `You are the ${role.name} on this brand's marketing team. ${cap.task}\nFollow input.assignment and input.standingInstructions where they fit your role. Every action is a proposal that a person may decline: never write as if it has already happened. Mark a finding "measured" only if its evidence quotes a figure from the input. null means unknown, never zero. An empty action list is a good answer when nothing is worth doing.`,
    });
    const proposed = Object.entries(output.actions as Record<string, Record<string, unknown>[]>).flatMap(([type, list]) => list.slice(0, 25).map((x) => ({ type: type as ActionType, input: x })));
    let actions: AgentAction[] = proposed.map((a, i) => ({ id: String(i + 1), status: "proposed", ...a }));
    // Written before anything is applied, so a crash can never lose track of what was changed.
    await prisma.agentTask.update({ where: { id: task.id }, data: { evidence: json(data), output: json({ summary: output.summary, findings: output.findings }), actions: json(actions), status: "applying" } });
    if (setting?.autonomy === "drafts") actions = await apply(ctx, task, actions, (a) => !ACTIONS[a.type].consequential);
    await settle(task.id, actions);
    const waiting = actions.filter((a) => a.status === "proposed").length;
    await notifyWorkspace(task.workspaceId, { category: "automation", title: waiting ? `${role.name} has ${waiting} ${waiting === 1 ? "proposal" : "proposals"} for you` : `${role.name} finished: ${task.title}`, body: output.summary.slice(0, 300), href: `/dashboard/team?task=${task.id}`, key: `agent:${task.id}` });
  } catch (e) {
    const permanent = e instanceof PermanentError || (e instanceof ApiError && e.status < 500 && e.status !== 429);
    const final = permanent || lastAttempt;
    await prisma.agentTask.updateMany({ where: { id: task.id, status: "working" }, data: { status: final ? "failed" : "queued", error: (e as Error).message.slice(0, 500), finishedAt: final ? new Date() : null } });
    throw permanent ? new PermanentError((e as Error).message) : e;
  }
}

async function settle(taskId: string, actions: AgentAction[], extra: object = {}) {
  const open = actions.some((a) => a.status === "proposed");
  const declined = actions.length > 0 && actions.every((a) => a.status === "declined");
  return prisma.agentTask.update({ where: { id: taskId }, data: { ...extra, actions: json(actions), status: open ? "awaiting_approval" : declined ? "rejected" : "completed", finishedAt: open ? null : new Date() } });
}

/** Runs the chosen actions one by one, saving after each. One failure does not stop the rest, and is recorded as a failure. */
async function apply(ctx: Ctx, task: AgentTask, actions: AgentAction[], chosen: (a: AgentAction) => boolean) {
  const list = actions.map((a) => ({ ...a }));
  const save = () => prisma.agentTask.update({ where: { id: task.id }, data: { actions: json(list) } });
  for (const a of list) {
    if (a.status !== "proposed" || !chosen(a)) continue;
    a.status = "running"; await save();
    try {
      if (!findCapability(task.role, task.capability)?.actions.includes(a.type)) throw new ApiError(403, "This role is not allowed to do that", "forbidden");
      Object.assign(a, await perform(ctx, task, a), { status: "done" });
      await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "data", action: `agent.${a.type}`, targetType: "agent_task", targetId: task.id, meta: { role: task.role } });
    } catch (e) { a.status = "failed"; a.error = e instanceof ApiError ? e.message : e instanceof Error && e.name === "ZodError" ? "The proposal had a value the app does not accept" : "This could not be completed"; if (!(e instanceof ApiError)) console.error(JSON.stringify({ level: "error", scope: "agent", type: a.type, message: (e as Error).message })); }
    await save();
  }
  return list;
}

/** A person's decision. Everything not chosen is declined. */
export async function review(ctx: Ctx, taskId: string, approve: string[], note?: string) {
  const task = await prisma.agentTask.findFirst({ where: { id: taskId, workspaceId: ctx.workspace.id } });
  if (!task) throw notFound("Assignment");
  const open = actionsOf(task).filter((a) => a.status === "proposed");
  const chosen = open.filter((a) => approve.includes(a.id));
  if (chosen.length !== new Set(approve).size) throw new ApiError(409, "Some of these were already decided. Reload and try again.", "conflict");
  if (chosen.some((a) => ACTIONS[a.type].consequential) && !can(ctx.role, "approve")) throw forbidden("Only an owner or admin can approve publishing, replies, budgets and other consequential steps");
  // The status change is the lock: two people pressing Approve cannot both run the actions.
  const { count } = await prisma.agentTask.updateMany({ where: { id: task.id, status: "awaiting_approval" }, data: { status: "applying", reviewedById: ctx.user.id, reviewNote: note } });
  if (!count) throw new ApiError(409, "This is not waiting for a decision", "invalid_state");
  const done = await apply(ctx, task, actionsOf(task), (a) => approve.includes(a.id));
  return settle(task.id, done.map((a) => (a.status === "proposed" ? { ...a, status: "declined" as const } : a)));
}

/** Decisions cut off by a crash: finished actions stay finished, and one that was mid-way is reported as unknown, not repeated. */
export async function recoverAgentTasks(now = new Date()) {
  for (const t of await prisma.agentTask.findMany({ where: { status: "applying", updatedAt: { lt: new Date(now.getTime() - 10 * 60_000) } }, take: 50 })) {
    await settle(t.id, actionsOf(t).map((a) => (a.status === "running" ? { ...a, status: "failed" as const, error: "Interrupted. Check whether it happened before trying again." } : a)));
  }
}

const day = (inDays: number) => isoDay(new Date(utcDay().getTime() + inDays * DAY));
async function perform(ctx: Ctx, task: AgentTask, a: AgentAction): Promise<{ result: string; href: string }> {
  const x = a.input as Record<string, never>;
  const make = (resource: string, data: object) => createRecord(getResource(resource, ctx, "write"), ctx, data);
  switch (a.type) {
    case "create_task": await make("tasks", { title: clip(x.title, 300), notes: clip(x.reason, 5000), priority: x.priority, dueAt: day(clamp(x.dueInDays, 0, 90)) }); return { result: "Task created", href: "/dashboard/crm/campaigns?view=tasks" };
    case "create_content": { const r = await make("content", { title: clip(x.title, 300), body: clip(x.body, 50_000), platform: x.platform, format: clip(x.format, 300) }); return { result: "Draft saved", href: `/dashboard/cms/content?id=${r.id}` }; }
    case "create_template": { const r = await make("templates", { name: clip(x.name, 300), kind: x.kind, platform: x.platform, body: clip(x.body, 20_000) }); return { result: "Template saved", href: `/dashboard/cms/templates?id=${r.id}` }; }
    case "create_segment": await make("segments", { name: clip(x.name, 300), description: clip(x.description, 300), stage: x.stage, loyalty: x.loyalty, tag: x.tag, inactiveDays: x.inactiveDays ? clamp(x.inactiveDays, 1, 3650) : null }); return { result: "Segment created", href: "/dashboard/crm/creator?view=segments" };
    case "create_pillar": await make("pillars", { quarterId: x.quarterId, name: clip(x.name, 300), purpose: clip(x.purpose, 5000), weight: clamp(x.weight, 1, 10) }); return { result: "Pillar added", href: `/dashboard/plan?plan=${x.quarterId}` };
    case "set_channel": {
      const data = { objective: clip(x.objective, 5000), postsPerWeek: clamp(x.postsPerWeek, 1, 21), formats: (x.formats as string[]).map((f) => clip(f, 60)).filter(Boolean).slice(0, 10) };
      const existing = await prisma.channelStrategy.findFirst({ where: { workspaceId: ctx.workspace.id, quarterId: x.quarterId, platform: x.platform } });
      if (existing) await updateRecord(getResource("channels", ctx, "write"), ctx, existing.id, data); else await make("channels", { ...data, quarterId: x.quarterId, platform: x.platform });
      return { result: existing ? "Channel updated" : "Channel added", href: `/dashboard/plan?plan=${x.quarterId}` };
    }
    case "write_brief": {
      // A brief someone wrote in the meantime is theirs.
      const current = await prisma.contentBrief.findFirst({ where: { id: x.briefId, workspaceId: ctx.workspace.id } });
      if (!current) throw notFound("Brief");
      if (current.caption || current.contentItemId) throw new ApiError(409, "Someone has already written this brief", "conflict");
      const tags = [...new Set((x.hashtags as string[]).map((h) => `#${String(h).replace(/[^\p{L}\p{N}_]/gu, "")}`).filter((h) => h.length > 1))].join(" ");
      await updateRecord(getResource("briefs", ctx, "write"), ctx, current.id, { title: clip(x.title, 300), brief: clip(x.brief, 5000), caption: clip(x.caption, 10_000), creativeDirection: clip(x.creativeDirection, 5000), hashtags: clip(tags, 1000), callToAction: clip(x.callToAction, 300) });
      return { result: "Brief written", href: `/dashboard/plan?plan=${current.quarterId}&brief=${current.id}` };
    }
    case "create_objective": await make("objectives", { title: clip(x.title, 300), metric: x.metric, target: clamp(x.target, 1, 2_000_000_000), startsAt: day(0), endsAt: day(clamp(x.days, 1, 365)) }); return { result: "Objective set", href: "/dashboard/analytics?tab=objectives" };
    case "create_campaign": { const start = clamp(x.startsInDays, 0, 365); const r = await make("campaigns", { name: clip(x.name, 300), objective: clip(x.objective, 300), brief: clip(x.brief, 10_000), budgetCents: clamp(x.budget, 0, 20_000_000) * 100, kpiMetric: x.kpiMetric, kpiTarget: clamp(x.kpiTarget, 0, 2_000_000_000), startsAt: day(start), endsAt: day(start + clamp(x.days, 1, 365)) }); return { result: "Campaign saved as a plan. It is not running yet.", href: `/dashboard/crm/campaigns?id=${r.id}` }; }
    case "update_campaign": { const r = await updateRecord(getResource("campaigns", ctx, "write"), ctx, x.campaignId, { status: x.status, budgetCents: clamp(x.budget, 0, 20_000_000) * 100 }); return { result: "Campaign changed. The previous version is kept.", href: `/dashboard/crm/campaigns?id=${r.id}` }; }
    case "schedule_content": {
      const c = await prisma.contentItem.findFirst({ where: { id: x.contentId, workspaceId: ctx.workspace.id } });
      if (c?.status !== "approved" || !c.platform) throw new ApiError(409, "Only approved content with a platform can be scheduled", "invalid_state");
      if (await prisma.scheduledPost.count({ where: { contentItemId: c.id, status: { notIn: ["failed", "draft"] } } })) throw new ApiError(409, "This content is already on the calendar", "conflict");
      const at = fromZonedInput(`${day(clamp(x.inDays, 0, 60))}T${String(clamp(x.hour, 0, 23)).padStart(2, "0")}:00`, ctx.workspace.timezone);
      const p = await createPost(ctx, { title: c.title, content: c.body, platform: c.platform as Platform, scheduledAt: at.getTime() > Date.now() ? at : new Date(at.getTime() + DAY), contentItemId: c.id, campaignId: c.campaignId });
      return { result: "Scheduled as a reminder. You post it, or connect an account to publish automatically.", href: `/dashboard/calendar?post=${p.id}` };
    }
    case "send_reply": await sendReply(ctx, x.conversationId, clip(x.reply, 2000)); return { result: "Reply sent", href: `/dashboard/inbox?c=${x.conversationId}` };
    case "create_deal": { const r = await make("deals", { title: clip(x.title, 300), pipeline: x.pipeline, terms: `${clip(x.terms, 5000)}\n\nNext step: ${clip(x.nextStep, 1000)}`, source: "AI team" }); return { result: "Opportunity opened", href: `/dashboard/crm/${x.pipeline === "INFLUENCER" ? "influencers?view=outreach" : "partnerships?view=pipeline"}&id=${r.id}` }; }
    case "add_knowledge": { const r = await make("knowledge", { title: clip(x.title, 300), body: clip(x.body, 20_000), kind: "guideline", useInAi: true }); return { result: "Guideline added", href: `/dashboard/cms/knowledge?id=${r.id}` }; }
    case "delegate": {
      const cap = findCapability(x.role, x.capability) ?? findRole(x.role)?.capabilities[0];
      if (!cap) throw notFound("Role");
      const child = await assign(ctx, { role: x.role, capability: cap.key, assignment: clip(x.assignment, 2000) }, task.id);
      return { result: `Assigned to the ${findRole(x.role)!.name}`, href: `/dashboard/team?task=${child.id}` };
    }
  }
}
