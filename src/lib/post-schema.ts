import { z } from "zod";
import { httpUrl } from "./http";
import { PLATFORMS } from "./platforms";

const at = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const id = z.string().max(60).nullable().optional();
export const postBody = z.strictObject({
  content: z.string().trim().min(1, "Write something first").max(63_000), platform: z.enum(PLATFORMS), scheduledAt: at,
  status: z.enum(["draft", "scheduled"]).optional(), title: z.string().trim().max(300).nullable().optional(), hashtags: z.string().trim().max(1000).nullable().optional(),
  mediaUrl: httpUrl.nullable().optional(), linkUrl: httpUrl.nullable().optional(), mode: z.enum(["auto", "reminder"]).optional(),
  recurrence: z.enum(["daily", "weekly", "monthly"]).nullable().optional(), recurrenceUntil: at.nullable().optional(), reminderMinutes: z.number().int().min(5).max(10_080).nullable().optional(),
  socialAccountId: id, campaignId: id, contentItemId: id,
});
/** A series is defined when it is created; individual posts are edited one at a time. */
export const postPatch = postBody.omit({ recurrence: true, recurrenceUntil: true }).partial();
