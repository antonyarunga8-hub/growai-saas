import type { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { clientIp } from "./http";
import { hmac } from "./crypto";
import { isoDay } from "./dates";
import { emitEvent } from "./automation/events";
import { notifyWorkspace } from "./notify";
import { PLAN_LIMITS, withinLimit } from "./plans";

/** Counts unique visitors without identifying them: the salt changes daily and the address is never stored. */
export const visitorHash = (req: NextRequest) => hmac(`${isoDay(new Date())}:${clientIp(req)}:${req.headers.get("user-agent") ?? ""}`).slice(0, 22);
export const isBot = (req: NextRequest) => /bot|crawl|spider|preview|facebookexternalhit|slurp/i.test(req.headers.get("user-agent") ?? "bot");
export const referrerHost = (v?: string | null) => (v && URL.canParse(v) ? new URL(v).hostname.slice(0, 100) : null);

/** Finds or creates a contact from a public form. An existing contact is linked but not overwritten by an anonymous visitor. */
export async function captureLead(workspaceId: string, lead: { name: string; email: string; source: string; consent: boolean; message?: string }) {
  let contact = await prisma.contact.findUnique({ where: { workspaceId_email: { workspaceId, email: lead.email } } });
  const isNew = !contact;
  if (!contact) {
    const { owner } = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { owner: { select: { plan: true } } } });
    const used = await prisma.contact.count({ where: { workspaceId } });
    contact = await prisma.contact.create({ data: { workspaceId, name: lead.name, email: lead.email, source: lead.source, stage: "lead", consentAt: lead.consent ? new Date() : null, subscription: lead.consent ? "subscribed" : "none" } });
    // Never turn a real lead away at the plan limit; keep it and tell the owner.
    if (!withinLimit(PLAN_LIMITS[owner.plan].contacts, used)) await notifyWorkspace(workspaceId, { category: "crm", title: "You have passed your plan's contact limit", body: "New leads are still being saved. Upgrade to add contacts by hand.", href: "/pricing", key: `contact-limit:${workspaceId}:${isoDay(new Date())}` }, ["OWNER"]);
  } // Anyone can type anyone's address here, so it never undoes an unsubscribe.
  else if (lead.consent && !contact.consentAt && contact.subscription !== "unsubscribed") await prisma.contact.update({ where: { id: contact.id }, data: { consentAt: new Date(), subscription: "subscribed" } });
  if (lead.message) await prisma.activity.create({ data: { workspaceId, contactId: contact.id, type: "message", body: lead.message } });
  if (isNew) {
    await notifyWorkspace(workspaceId, { category: "crm", title: `New lead: ${lead.name}`, body: `From ${lead.source}`, href: "/dashboard/crm/sales?view=leads" });
    await emitEvent(workspaceId, "lead.created", `lead:${contact.id}`, { contactId: contact.id, name: lead.name, email: lead.email, source: lead.source });
  }
  return contact;
}
