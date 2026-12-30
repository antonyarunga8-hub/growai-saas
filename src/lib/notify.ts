import { prisma, type Db } from "./prisma";
import { enqueue } from "./jobs/queue";
import { appUrl } from "./email";

export const NOTIFICATION_CATEGORIES = ["publishing", "campaign", "crm", "billing", "security", "automation", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
type Preferences = Partial<Record<NotificationCategory, { inApp?: boolean; email?: boolean; push?: boolean }>>;

/** Email defaults on only where missing the message has a real cost. */
export const DEFAULT_EMAIL: Record<NotificationCategory, boolean> = {
  publishing: true, campaign: false, crm: false, billing: true, security: true, automation: false, system: false,
};

export interface NotificationInput {
  category: NotificationCategory; title: string; body?: string; href?: string; workspaceId?: string | null;
  /** Prevents duplicate emails when a job is retried. */
  key?: string;
}

export async function notifyUser(userId: string, n: NotificationInput, db: Db = prisma) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, notificationPreferences: true, pushSubscriptions: { select: { id: true } } } });
  if (!user) return;
  const pref = (user.notificationPreferences as Preferences)[n.category] ?? {};
  // Security notices cannot be silenced: they are how a user learns of a takeover.
  const locked = n.category === "security";
  if (locked || pref.inApp !== false) {
    await db.notification.create({ data: { userId, workspaceId: n.workspaceId, category: n.category, title: n.title, body: n.body, href: n.href } });
  }
  if (user.email && (locked || (pref.email ?? DEFAULT_EMAIL[n.category]))) {
    await enqueue("email", {
      to: user.email, subject: n.title, body: n.body ?? n.title,
      action: n.href ? { label: "Open GrowAI", url: appUrl(n.href) } : undefined,
    }, { dedupeKey: n.key ? `email:${userId}:${n.key}` : undefined }, db);
  }
  // Turning alerts on in a browser is the choice to get them, so a category is on until it is switched off.
  if (locked || pref.push !== false) for (const s of user.pushSubscriptions) await enqueue("push", { subscriptionId: s.id, title: n.title, href: n.href }, { maxAttempts: 3, dedupeKey: n.key ? `push:${s.id}:${n.key}` : undefined }, db);
}

/** Notifies everyone who can act on workspace events (not viewers or clients). */
export async function notifyWorkspace(workspaceId: string, n: NotificationInput, roles: ("OWNER" | "ADMIN" | "EDITOR" | "CLIENT")[] = ["OWNER", "ADMIN", "EDITOR"]) {
  const members = await prisma.membership.findMany({ where: { workspaceId, role: { in: roles } }, select: { userId: true } });
  for (const m of members) await notifyUser(m.userId, { ...n, workspaceId });
}
