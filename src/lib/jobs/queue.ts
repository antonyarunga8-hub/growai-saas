import type { Job } from "@prisma/client";
import { prisma, json, type Db } from "../prisma";

export type JobType = "publish_post" | "post_reminder" | "sync_account" | "sync_inbox" | "run_workflow" | "email" | "generate_report" | "sync_competitor" | "clear_upload" | "agent_task" | "push";
export interface EnqueueOptions { runAt?: Date; dedupeKey?: string; maxAttempts?: number }

/** Safe to call repeatedly: a duplicate dedupeKey is ignored. */
export async function enqueue(type: JobType, payload: object, options: EnqueueOptions = {}, db: Db = prisma) {
  const { count } = await db.job.createMany({ data: [{ type, payload: json(payload), ...options }], skipDuplicates: true });
  return count === 1;
}

const LEASE_MINUTES = 10;

/** Atomically claims due jobs. SKIP LOCKED lets any number of workers run side by side. */
export const claimJobs = (workerId: string, limit: number) => prisma.$queryRaw<Job[]>`
  UPDATE "Job" SET "status" = 'running', "lockedAt" = now() AT TIME ZONE 'utc', "lockedBy" = ${workerId}, "attempts" = "attempts" + 1
  WHERE "id" IN (
    SELECT "id" FROM "Job" WHERE "status" = 'queued' AND "runAt" <= now() AT TIME ZONE 'utc'
    ORDER BY "runAt" LIMIT ${limit} FOR UPDATE SKIP LOCKED
  ) RETURNING *`;

/** Jobs whose worker died mid-run go back in the queue once their lease lapses. */
export async function releaseStalledJobs() {
  const lockedAt = { lt: new Date(Date.now() - LEASE_MINUTES * 60_000) };
  await prisma.job.updateMany({ where: { status: "running", lockedAt }, data: { status: "queued", lockedAt: null, lastError: "Worker stopped before finishing" } });
}

export const backoffMs = (attempt: number) => Math.min(60 * 60_000, 30_000 * 2 ** (attempt - 1));

/** Thrown for failures a retry cannot fix (rejected content, revoked access). */
export class PermanentError extends Error {}

export async function runJob(job: Job, handler: (payload: never, job: Job) => Promise<void>) {
  try {
    await handler(job.payload as never, job);
    await prisma.job.update({ where: { id: job.id }, data: { status: "done", finishedAt: new Date(), lockedAt: null, lastError: null } });
    return "done" as const;
  } catch (error) {
    const lastError = (error instanceof Error ? error.message : String(error)).slice(0, 1000);
    const dead = error instanceof PermanentError || job.attempts >= job.maxAttempts;
    await prisma.job.update({
      where: { id: job.id },
      data: dead
        ? { status: "dead", finishedAt: new Date(), lockedAt: null, lastError }
        : { status: "queued", lockedAt: null, lastError, runAt: new Date(Date.now() + backoffMs(job.attempts)) },
    });
    return dead ? ("dead" as const) : ("retry" as const);
  }
}
