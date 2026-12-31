import { prisma, json } from "../prisma";
import { ACTIVE_WORKSPACE } from "../context";
import { enqueue } from "../jobs/queue";
import { notifyWorkspace } from "../notify";
import { matches, type Trigger, type WorkflowCondition } from "./definitions";

/**
 * Fans an event out to matching workflows. The unique (workflow, eventKey) pair means the same event
 * delivered twice starts each workflow once.
 */
export async function emitEvent(workspaceId: string, trigger: Trigger, eventKey: string, payload: Record<string, unknown>) {
  const workflows = await prisma.workflow.findMany({ where: { workspaceId, trigger, enabled: true, workspace: ACTIVE_WORKSPACE } });
  for (const w of workflows) {
    if (!matches(w.conditions as unknown as WorkflowCondition[], payload)) continue;
    const { count } = await prisma.workflowRun.createMany({
      data: [{ workspaceId, workflowId: w.id, eventKey, payload: json(payload), actions: json(w.actions), status: w.requireApproval ? "awaiting_approval" : "queued" }],
      skipDuplicates: true,
    });
    if (!count) continue;
    const run = await prisma.workflowRun.findUniqueOrThrow({ where: { workflowId_eventKey: { workflowId: w.id, eventKey } } });
    if (run.status === "awaiting_approval") await notifyWorkspace(workspaceId, { category: "automation", title: `Approve an automation: ${w.name}`, body: "It is waiting for your decision and has done nothing yet.", href: "/dashboard/automations", key: `run-approval:${run.id}` }, ["OWNER", "ADMIN"]);
    if (run.status === "queued") await enqueue("run_workflow", { runId: run.id }, { dedupeKey: `workflow:${run.id}`, maxAttempts: 4 });
  }
}
