import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { COURSES, findLesson } from "@/lib/academy";
import { notFound } from "@/lib/errors";

export const GET = route({}, async ({ ctx }) => {
  const progress = await prisma.lessonProgress.findMany({ where: { userId: ctx.user.id } });
  const done = new Set(progress.map((p) => p.lessonId));
  const next = COURSES.flatMap((c) => c.lessons.map((l) => ({ course: c.key, ...l }))).find((l) => !done.has(l.id) && (!l.platform || ctx.workspace.platforms.includes(l.platform)));
  return { courses: COURSES, progress, recommended: next?.id ?? null };
});
export const POST = route({ body: z.strictObject({ lessonId: z.string().max(60), assignment: z.string().trim().max(5000).optional() }) }, async ({ ctx, body }) => {
  if (!findLesson(body.lessonId)) throw notFound("Lesson");
  const key = { userId: ctx.user.id, lessonId: body.lessonId };
  await prisma.lessonProgress.upsert({ where: { userId_lessonId: key }, create: { ...key, assignment: body.assignment }, update: { assignment: body.assignment } });
});
