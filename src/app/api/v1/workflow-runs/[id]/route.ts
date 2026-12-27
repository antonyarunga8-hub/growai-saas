import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { enqueue } from "@/lib/jobs/queue";

const FROM = { approve: "awaiting_approval", reject: "awaiting_approval", retry: "failed" } as const;
export const POST = route({ can: "approve", body: z.strictObject({ action: z.enum(["approve", "reject", "retry"]) }) }, async ({ ctx, params, body }) => {
  const reject = body.action === "reject";
  const { count } = await prisma.workflowRun.updateMany({ where: { id: params.id, workspaceId: ctx.workspace.id, status: FROM[body.action] }, data: reject ? { status: "rejected", finishedAt: new Date() } : { status: "queued", error: null, finishedAt: null } });
  if (!count) throw new ApiError(409, "That run is no longer waiting for this", "invalid_state");
  if (!reject) await enqueue("run_workflow", { runId: params.id }, { maxAttempts: 4 });
});
