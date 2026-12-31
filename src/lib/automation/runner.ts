import { z } from "zod";
import { prisma, json } from "../prisma";
import { resolveContext } from "../context";
import { createRecord } from "../resources/engine";
import { RESOURCES } from "../resources/definitions";
import { notifyWorkspace } from "../notify";
import { enqueue, PermanentError } from "../jobs/queue";
import { appUrl, emailConfigured } from "../email";
import { PLAN_LIMITS } from "../plans";
import { DAY } from "../dates";
import { fill, type WorkflowAction } from "./definitions";
import type { ReportType } from "../reports";

/** Automations act for the workspace's owner, whose plan and limits apply. */
async function ownerContext(workspaceId: string) {
  const { owner } = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { owner: true } });
  return resolveContext(owner, "cookie", workspaceId, true);
}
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
      if (!emailConfigured()) return "Skipped: this server has no email service";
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
    case "set_contact_stage": {
      const { count } = await prisma.contact.updateMany({ where: { id: String(p.contactId ?? ""), workspaceId }, data: { stage: a.stage } });
      return count ? `Moved to ${a.stage}` : "Skipped: this event has no contact";
    }
    case "add_contact": {
      const email = z.email().safeParse(String(p.email ?? "").trim().toLowerCase()).data, name = String(p.name ?? email ?? "").trim().slice(0, 300);
      if (!name) return "Skipped: no name or email was sent";
      let contact = email ? await prisma.contact.findFirst({ where: { workspaceId, email } }) : null;
      const known = Boolean(contact);
      contact ??= (await createRecord(RESOURCES.contacts, await ownerContext(workspaceId), { name, email, stage: a.stage, source: "webhook", tags: a.tag ? [a.tag] : [] })) as never;
      p.contactId = contact!.id;
      await prisma.workflowRun.update({ where: { id: runId }, data: { payload: json(p) } });
      return known ? "Already a contact" : "Contact added";
    }
    case "ask_team": {
      const { assign } = await import("../ai/team-work");
      const t = await assign(await ownerContext(workspaceId), { role: a.role, capability: a.capability, assignment: a.assignment && fill(a.assignment, p) });
      return `Assigned: ${t.title}`;
    }
    case "webhook": return (await import("../webhooks")).deliver(workspaceId, a.endpointId, { id: `${runId}:${index}`, event: "automation.run", data: p });
    case "wait": throw new Error("wait is handled by the runner");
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
  const run = await prisma.workflowRun.findUnique({ where: { id: runId }, include: { workflow: true, workspace: { select: { owner: { select: { suspendedAt: true } } } } } });
  if (!run || !["queued", "running", "waiting"].includes(run.status)) return;
  const stopped = run.workspace.owner.suspendedAt ? "This workspace is suspended" : run.workflow.enabled ? null : "The workflow was turned off";
  if (stopped) { await prisma.workflowRun.update({ where: { id: runId }, data: { status: "skipped", error: stopped, finishedAt: new Date() } }); return; }
  await prisma.workflowRun.update({ where: { id: runId }, data: { status: "running" } });
  const actions = (run.actions ?? run.workflow.actions) as unknown as WorkflowAction[];
  const log = [...(run.log as unknown as Step[])];
  for (let i = run.cursor; i < actions.length; i++) {
    const step = actions[i];
    if (step.type === "wait") {
      const until = new Date(Date.now() + step.days * DAY);
      log.push({ at: new Date().toISOString(), action: "wait", ok: true, detail: `Continues on ${until.toISOString().slice(0, 10)}` });
      // Queued first: if this stops half way, the later job finds the run and carries on.
      await enqueue("run_workflow", { runId }, { runAt: until, dedupeKey: `workflow:${runId}:${i + 1}`, maxAttempts: 4 });
      await prisma.workflowRun.update({ where: { id: runId }, data: { cursor: i + 1, log: json(log), status: "waiting" } });
      return;
    }
    try {
      const detail = await perform(run.workspaceId, runId, i, actions[i], run.payload as Payload);
      log.push({ at: new Date().toISOString(), action: actions[i].type, ok: true, detail });
      await prisma.workflowRun.update({ where: { id: runId }, data: { cursor: i + 1, log: json(log) } });
    } catch (e) {
      const error = (e as Error).message, final = lastAttempt || e instanceof PermanentError;
      log.push({ at: new Date().toISOString(), action: actions[i].type, ok: false, detail: error });
      await prisma.workflowRun.update({ where: { id: runId }, data: { log: json(log), error, status: final ? "failed" : "queued", finishedAt: final ? new Date() : null } });
      throw final ? new PermanentError(error) : e;
    }
  }
  await prisma.workflowRun.update({ where: { id: runId }, data: { status: "succeeded", error: null, finishedAt: new Date() } });
}
