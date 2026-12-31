import { prisma, json } from "../prisma";
import { ApiError, forbidden, notFound } from "../errors";
import { can } from "../permissions";
import type { Ctx } from "../context";
import { audit } from "../audit";
import { emitEvent } from "../automation/events";
import { withinLimit } from "../plans";
import { randomToken } from "../crypto";
import { DAY, fromZonedInput, isoDay, startOfWeek } from "../dates";
import { withStages } from "../quarter-stage";
import { RESOURCES, type ResourceDef } from "./definitions";
import { resourceSchema } from "./schema";

type Row = Record<string, unknown> & { id: string };
interface Delegate {
  findMany(a: object): Promise<Row[]>; findFirst(a: object): Promise<Row | null>; count(a: object): Promise<number>;
  create(a: object): Promise<Row>; update(a: object): Promise<Row>; deleteMany(a: object): Promise<{ count: number }>;
}
const delegate = (def: ResourceDef, db: object = prisma) => (db as Record<string, Delegate>)[def.model];

export function getResource(key: string, ctx: Ctx, action: "read" | "write"): ResourceDef {
  const def = Object.hasOwn(RESOURCES, key) ? RESOURCES[key] : undefined;
  if (!def) throw notFound("Resource");
  if (!can(ctx.role, action) && !(action === "read" && def.clientVisible && can(ctx.role, "review"))) throw forbidden();
  return def;
}

const include = (def: ResourceDef) => {
  const relations = def.fields.flatMap((f) => (f.relation ? [[f.relation.as, { select: { id: true, [f.relation.label]: true } }]] : []));
  return relations.length ? Object.fromEntries(relations) : undefined;
};
/** Clients never see drafts. */
const roleScope = (def: ResourceDef, ctx: Ctx) => (ctx.role === "CLIENT" && def.key === "content" ? { status: { notIn: ["draft", "archived"] } } : {});

export async function listRecords(def: ResourceDef, ctx: Ctx, query: URLSearchParams, page: { take: number; skip: number }) {
  const where: Record<string, unknown> = { workspaceId: ctx.workspace.id, AND: [roleScope(def, ctx)] };
  const q = query.get("q")?.trim().slice(0, 100);
  if (q) where.OR = def.search.map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  for (const f of def.fields) {
    const value = query.get(f.name);
    if (!value) continue;
    if (f.type === "select" || f.type === "relation") where[f.name] = value;
    else if (f.type === "bool") where[f.name] = value === "true";
    else if (f.type === "tags") where[f.name] = { has: value };
  }
  const requested = query.get("sort") ?? "";
  const sort = def.fields.some((f) => f.name === requested && f.type !== "tags") || requested === "createdAt" ? requested : def.sort ?? "createdAt";
  const dir = query.get("dir") === "asc" || (!query.get("dir") && ["dueAt", "endsAt"].includes(sort)) ? "asc" : "desc";
  const [items, total] = await Promise.all([
    delegate(def).findMany({ where, include: include(def), orderBy: [{ [sort]: dir }, { id: "asc" }], ...page }),
    delegate(def).count({ where }),
  ]);
  if (def.key === "briefs") await withStages(items as never);
  return { items, total };
}

export async function getRecord(def: ResourceDef, ctx: Ctx, id: string) {
  const row = await delegate(def).findFirst({ where: { id, workspaceId: ctx.workspace.id, ...roleScope(def, ctx) }, include: include(def) });
  if (!row) throw notFound(def.label);
  if (def.key === "briefs") await withStages([row] as never);
  return row;
}

/** A relation may only point inside the same workspace; otherwise ids could be used to read or tag another tenant's records. */
async function assertRelations(def: ResourceDef, ctx: Ctx, data: Record<string, unknown>) {
  for (const f of def.fields) {
    const id = f.relation && data[f.name];
    if (!id) continue;
    const found = f.relation!.resource === "members"
      ? await prisma.membership.findFirst({ where: { workspaceId: ctx.workspace.id, userId: String(id) } })
      : await delegate(RESOURCES[f.relation!.resource]).findFirst({ where: { id, workspaceId: ctx.workspace.id } });
    if (!found) throw new ApiError(400, `${f.label} was not found in this workspace`, "invalid_relation");
  }
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
function check(def: ResourceDef, next: Record<string, unknown>) {
  if (def.key === "landing-pages" && next.slug !== undefined && !SLUG.test(String(next.slug))) throw new ApiError(400, "Address must be 3–60 lowercase letters, numbers or dashes", "invalid");
  if (def.key === "knowledge" && (next.slug || next.published) && !SLUG.test(String(next.slug ?? ""))) throw new ApiError(400, "Give the page an address of 3–60 lowercase letters, numbers or dashes", "invalid");
  const [start, end] = [next.startsAt, next.endsAt] as (Date | null | undefined)[];
  if (start && end && end < start) throw new ApiError(400, "The end date must be after the start date", "invalid");
}

/** Fields the server derives from a change, so clients cannot forget or forge them. */
function derive(def: ResourceDef, ctx: Ctx, data: Record<string, unknown>, before?: Row) {
  const now = new Date();
  // A form sends a day without a time. It means nine in the morning where the workspace is, as in a laid-out plan.
  if (def.key === "briefs" && data.plannedFor instanceof Date && data.plannedFor.getTime() % DAY === 0) data.plannedFor = fromZonedInput(`${isoDay(data.plannedFor)}T09:00`, ctx.workspace.timezone);
  if (def.key === "quarters" && data.startsAt) data.startsAt = startOfWeek(data.startsAt as Date);
  const changed = (field: string) => data[field] !== undefined && data[field] !== before?.[field];
  if (def.key === "tasks" && changed("status")) data.completedAt = data.status === "done" ? now : null;
  if (def.key === "deals" && changed("stage")) data.closedAt = ["won", "lost"].includes(String(data.stage)) ? now : null;
  if (def.key === "orders" && changed("status")) {
    if (["paid", "fulfilled"].includes(String(data.status))) data.paidAt = before?.paidAt ?? now;
    else if (["pending", "cancelled"].includes(String(data.status))) data.paidAt = null;
  }
}

async function afterWrite(def: ResourceDef, ctx: Ctx, row: Row, before?: Row) {
  const ws = ctx.workspace.id;
  if (def.key === "contacts" && !before && row.stage === "lead") {
    await emitEvent(ws, "lead.created", `lead:${row.id}`, { contactId: row.id, name: row.name, email: row.email, source: row.source });
  }
  if (def.key === "contacts" && before && before.stage !== row.stage) await emitEvent(ws, "contact.stage_changed", `stage:${row.id}:${row.stage}:${(row.updatedAt as Date).getTime()}`, { contactId: row.id, name: row.name, email: row.email, from: before.stage, to: row.stage });
  if (def.key === "tasks" && row.status === "done" && before?.status !== "done") await emitEvent(ws, "task.completed", `task-done:${row.id}:${(row.completedAt as Date).getTime()}`, { taskId: row.id, contactId: row.contactId, title: row.title });
  if (def.key === "orders" && !before) await emitEvent(ws, "order.created", `order:${row.id}`, { orderId: row.id, contactId: row.contactId, amount: Number(row.amountCents) / 100, source: row.source });
  if (def.key === "activities" && !before && row.contactId) {
    await prisma.contact.updateMany({ where: { id: String(row.contactId), workspaceId: ws, OR: [{ lastContactedAt: null }, { lastContactedAt: { lt: row.occurredAt as Date } }] }, data: { lastContactedAt: row.occurredAt as Date } });
  }
  if (def.key === "deals" && before && before.stage !== row.stage) {
    await prisma.activity.create({ data: { workspaceId: ws, type: "system", body: `Deal "${row.title}" moved from ${before.stage} to ${row.stage}`, dealId: row.id, contactId: row.contactId as string | null, companyId: row.companyId as string | null, createdById: ctx.user.id } });
    if (row.stage === "won") {
      if (row.contactId) await prisma.contact.updateMany({ where: { id: String(row.contactId), workspaceId: ws, stage: { in: ["lead", "follower", "prospect"] } }, data: { stage: "customer" } });
      await emitEvent(ws, "deal.won", `deal-won:${row.id}:${(row.closedAt as Date).getTime()}`, { dealId: row.id, contactId: row.contactId, title: row.title, value: Number(row.valueCents) / 100, pipeline: row.pipeline });
    }
  }
}

/** Columns that cannot be empty in the database: a cleared field means "now" or no text, not an error. */
function parseInput(def: ResourceDef, mode: "create" | "update", input: unknown) {
  const data = resourceSchema(def, mode).parse(input) as Record<string, unknown>;
  if (def.key === "activities" && data.occurredAt === null) delete data.occurredAt;
  if ((def.key === "content" || def.key === "landing-pages") && data.body === null) data.body = "";
  return data;
}

export async function createRecord(def: ResourceDef, ctx: Ctx, input: unknown) {
  const data = parseInput(def, "create", input);
  if (def.key === "contacts" && !withinLimit(ctx.limits.contacts, await prisma.contact.count({ where: { workspaceId: ctx.workspace.id } }))) {
    throw new ApiError(402, `Your plan includes ${ctx.limits.contacts} contacts. Upgrade to add more.`, "plan_limit");
  }
  check(def, data);
  derive(def, ctx, data);
  await assertRelations(def, ctx, data);
  if (def.key === "affiliates") data.code = randomToken(6);
  if (def.key === "activities" || def.key === "content") data.createdById = ctx.user.id;
  if (def.key === "content") data.versions = { create: { version: 1, title: data.title, body: data.body ?? "", createdById: ctx.user.id } };
  if (def.key === "content") data.body ??= "";
  if (def.key === "landing-pages") data.body ??= "";
  const row = await delegate(def).create({ data: { ...data, workspaceId: ctx.workspace.id }, include: include(def) });
  await afterWrite(def, ctx, row);
  return row;
}

export async function updateRecord(def: ResourceDef, ctx: Ctx, id: string, input: unknown) {
  const data = parseInput(def, "update", input);
  const before = await getRecord(def, ctx, id);
  check(def, { ...before, ...data });
  derive(def, ctx, data, before);
  await assertRelations(def, ctx, data);
  if (def.key === "content") return updateContent(def, ctx, before, data);
  if (def.revisions) await saveRevision(def, ctx, before, data);
  const row = await delegate(def).update({ where: { id, workspaceId: ctx.workspace.id }, data, include: include(def) });
  await afterWrite(def, ctx, row, before);
  return row;
}

const plain = (v: unknown) => JSON.stringify(v instanceof Date ? v.toISOString() : v ?? null);
async function saveRevision(def: ResourceDef, ctx: Ctx, before: Row, data: Record<string, unknown>) {
  const changed = Object.keys(data).filter((k) => plain(data[k]) !== plain(before[k]));
  if (!changed.length) return;
  const fields = def.fields.filter((f) => !f.readOnly).map((f) => f.name);
  await prisma.revision.create({ data: { workspaceId: ctx.workspace.id, resource: def.key, recordId: before.id, changed, createdById: ctx.user.id, data: json(Object.fromEntries(fields.map((f) => [f, before[f] ?? null]))) } });
}
export async function listRevisions(def: ResourceDef, ctx: Ctx, id: string) {
  const [items, members] = await Promise.all([
    prisma.revision.findMany({ where: { workspaceId: ctx.workspace.id, resource: def.key, recordId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.membership.findMany({ where: { workspaceId: ctx.workspace.id }, select: { userId: true, user: { select: { name: true } } } }),
  ]);
  return items.map((r) => ({ ...r, by: members.find((m) => m.userId === r.createdById)?.user.name ?? "A former member" }));
}
/** Restoring is an ordinary edit, so it is checked, and can itself be undone. */
export async function restoreRevision(def: ResourceDef, ctx: Ctx, id: string, revisionId: string) {
  const r = await prisma.revision.findFirst({ where: { id: revisionId, workspaceId: ctx.workspace.id, resource: def.key, recordId: id } });
  if (!r) throw notFound("Version");
  return updateRecord(def, ctx, id, Object.fromEntries(Object.entries(r.data as Record<string, unknown>).filter(([k, v]) => v !== null || def.fields.find((f) => f.name === k)?.default === undefined)));
}

/** Text edits create a version, and withdraw an approval that was given to different words. */
async function updateContent(def: ResourceDef, ctx: Ctx, before: Row, data: Record<string, unknown>) {
  const textChanged = (["title", "body"] as const).some((k) => data[k] !== undefined && (data[k] ?? "") !== before[k]);
  if (data.body === null) data.body = "";
  if (!textChanged) return delegate(def).update({ where: { id: before.id, workspaceId: ctx.workspace.id }, data, include: include(def) });
  const version = Number(before.version) + 1;
  return prisma.$transaction(async (tx) => {
    await tx.contentVersion.create({ data: { contentItemId: before.id, version, title: String(data.title ?? before.title), body: String(data.body ?? before.body), createdById: ctx.user.id } });
    const reset = ["approved", "in_review"].includes(String(before.status)) ? { status: "draft", approvedById: null, approvedAt: null } : {};
    return delegate(def, tx).update({ where: { id: before.id, workspaceId: ctx.workspace.id }, data: { ...data, ...reset, version }, include: include(def) });
  });
}

export async function deleteRecord(def: ResourceDef, ctx: Ctx, id: string) {
  const { count } = await delegate(def).deleteMany({ where: { id, workspaceId: ctx.workspace.id } });
  if (!count) throw notFound(def.label);
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "data", action: `${def.key}.deleted`, targetType: def.key, targetId: id });
}

/** Leading = + - @ would execute as a formula when the export is opened in a spreadsheet. */
export const csvCell = (value: unknown) => {
  let s = value == null ? "" : value instanceof Date ? value.toISOString() : Array.isArray(value) ? value.join("; ") : String(value);
  if (typeof value !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
export function recordsToCsv(def: ResourceDef, rows: Row[]) {
  return toCsv(["id", ...def.fields.map((f) => f.label)], rows.map((r) => [r.id, ...def.fields.map((f) =>
    f.relation ? (r[f.relation.as] as Row | null)?.[f.relation.label] : f.type === "money" ? Number(r[f.name]) / 100 : r[f.name])]));
}

export const segmentWhere = (s: { workspaceId: string; stage: string | null; loyalty: string | null; platform: string | null; source: string | null; tag: string | null; inactiveDays: number | null }) => ({
  workspaceId: s.workspaceId,
  ...(s.stage && { stage: s.stage }), ...(s.loyalty && { loyalty: s.loyalty }), ...(s.platform && { platform: s.platform }), ...(s.source && { source: s.source }),
  ...(s.tag && { tags: { has: s.tag } }),
  ...(s.inactiveDays && { OR: [{ lastContactedAt: null }, { lastContactedAt: { lt: new Date(Date.now() - s.inactiveDays * 86_400_000) } }] }),
});
