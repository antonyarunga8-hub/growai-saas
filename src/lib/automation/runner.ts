import { prisma, json } from "../prisma";
import { notifyWorkspace } from "../notify";
import { enqueue, PermanentError } from "../jobs/queue";
import { appUrl } from "../email";
import { PLAN_LIMITS } from "../plans";
import { DAY } from "../dates";
import { fill, type WorkflowAction } from "./definitions";
import type { ReportType } from "../reports";

type Payload = Record<string, unknown>;
interface Step { at: string; action: string; ok: boolean; detail: string }

async function perform(workspaceId: string, runId: string, index: number, a: WorkflowAction, p: Payload): Promise<string> {
  switch (a.type) {
    case "notify":
      await notifyWorkspace(workspaceId, { category: "automation", title: fill(a.title, p), body: a.body && fill(a.body, p), href: "/dashboard/automations", key: `run:${runId}:${index}` });
      return "Team notified";
    case "create_task": {
      const contactId = p.contactId ? (await prisma.contact.findFirst({ where: { id: String(p.contactId), workspaceId } }))?.id : undefined;
      await prisma.task.create({ data: { workspaceId, title: fill(a.title, p).slice(0, 300), contactId, dueAt: new Date(Date.now() + a.dueInDays * DAY) } });
      return "Task created";
    }
    case "email_team": {
      const team = await prisma.membership.findMany({ where: { workspaceId, role: { in: ["OWNER", "ADMIN"] } }, include: { user: { select: { email: true } } } });
      for (const m of team) if (m.user.email) await enqueue("email", { to: m.user.email, subject: fill(a.subject, p), body: fill(a.body, p), action: { label: "Open GrowAI", url: appUrl("/dashboard") } }, { dedupeKey: `run:${runId}:${index}:${m.userId}` });
      return `Email queued for ${team.length}`;
    }
    case "tag_contact": {
      const contact = p.contactId ? await prisma.contact.findFirst({ where: { id: String(p.contactId), workspaceId } }) : null;
      if (!contact) return "Skipped: this event has no contact";
      if (!contact.tags.includes(a.tag)) await prisma.contact.update({ where: { id: contact.id }, data: { tags: { push: a.tag } } });
      return `Tagged ${a.tag}`;
    }
    case "generate_report": {
      const { saveReport } = await import("../reports");
      return `Saved: ${(await saveReport(workspaceId, a.report as ReportType)).title}`;
    }
    case "suggest_content": {
      const { generate } = await import("../ai/generate");
      const { owner, ...workspace } = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { owner: { select: { id: true, plan: true } } } });
      const topic = a.topic || workspace.niche;
      if (!topic) return "Skipped: add your niche in workspace settings first";
      await generate({ user: owner, workspace, limits: PLAN_LIMITS[owner.plan] }, "ideas", { topic });
      return "Ideas saved to your studio history";
    }
  }
}

/** Resumes at the saved cursor, so a retry continues after the last completed action. */
export async function executeRun(runId: string, lastAttempt: boolean) {
  const run = await prisma.workflowRun.findUnique({ where: { id: runId }, include: { workflow: true } });
  if (!run || !["queued", "running"].includes(run.status)) return;
  if (!run.workflow.enabled) { await prisma.workflowRun.update({ where: { id: runId }, data: { status: "skipped", error: "The workflow was turned off", finishedAt: new Date() } }); return; }
  await prisma.workflowRun.update({ where: { id: runId }, data: { status: "running" } });
  const actions = run.workflow.actions as unknown as WorkflowAction[];
  const log = [...(run.log as unknown as Step[])];
  for (let i = run.cursor; i < actions.length; i++) {
    try {
      const detail = await perform(run.workspaceId, runId, i, actions[i], run.payload as Payload);
      log.push({ at: new Date().toISOString(), action: actions[i].type, ok: true, detail });
      await prisma.workflowRun.update({ where: { id: runId }, data: { cursor: i + 1, log: json(log) } });
    } catch (e) {
      const error = (e as Error).message;
      log.push({ at: new Date().toISOString(), action: actions[i].type, ok: false, detail: error });
      await prisma.workflowRun.update({ where: { id: runId }, data: { log: json(log), error, status: lastAttempt ? "failed" : "queued", finishedAt: lastAttempt ? new Date() : null } });
      throw lastAttempt ? new PermanentError(error) : e;
    }
  }
  await prisma.workflowRun.update({ where: { id: runId }, data: { status: "succeeded", error: null, finishedAt: new Date() } });
}
