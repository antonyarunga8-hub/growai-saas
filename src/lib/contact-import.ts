import type { Ctx } from "./context";
import { audit } from "./audit";
import { ApiError } from "./errors";
import { prisma } from "./prisma";
import { RESOURCES } from "./resources/definitions";
import { resourceSchema } from "./resources/schema";
import { ZodError } from "zod";

export const IMPORT_ROWS = 2000;

/** Reads quoted cells, doubled quotes and line breaks inside quotes. Spreadsheets in many countries separate with a semicolon. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, ""), first = source.slice(0, source.search(/[\r\n]|$/));
  const separator = [",", ";", "\t"].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const endRow = () => { row.push(cell); cell = ""; if (row.some((c) => c.trim())) rows.push(row); row = []; };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) { if (c !== '"') cell += c; else if (source[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === separator) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && source[i + 1] === "\n") i++; endRow(); }
    else cell += c;
  }
  if (quoted) throw new ApiError(400, "The file ends inside a quoted cell. Export it again and retry.", "invalid");
  endRow();
  return rows;
}

const def = RESOURCES.contacts, fields = def.fields.filter((f) => !f.readOnly);
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string> = { fullname: "name", emailaddress: "email", mail: "email", phonenumber: "phone", mobile: "phone", organisation: "companyId", organization: "companyId", company: "companyId", username: "handle", followers: "audienceSize" };
const column = (head: string) => fields.find((f) => [f.name, f.label].some((n) => plain(n) === plain(head)))?.name ?? ALIASES[plain(head)];

/** Existing people are never changed. Bad rows are named and left out; the good ones are saved. Automations do not run for imports. */
export async function importContacts(ctx: Ctx, csv: string, dryRun: boolean) {
  const [head, ...lines] = parseCsv(csv);
  if (!head || !lines.length) throw new ApiError(400, "The file needs a row of column names and at least one contact", "invalid");
  if (lines.length > IMPORT_ROWS) throw new ApiError(400, `A file can have up to ${IMPORT_ROWS} contacts. Split it into smaller files.`, "invalid");
  const columns = head.map(column);
  if (!columns.includes("name")) throw new ApiError(400, "The file needs a column called Name", "invalid");
  if (new Set(columns.filter(Boolean)).size !== columns.filter(Boolean).length) throw new ApiError(400, "Two columns have the same meaning. Remove one.", "invalid");
  const workspaceId = ctx.workspace.id, schema = resourceSchema(def, "create");
  const companies = new Map((await prisma.company.findMany({ where: { workspaceId }, select: { id: true, name: true } })).map((c) => [c.name.toLowerCase(), c.id]));

  const errors: { row: number; message: string }[] = [], good: { row: number; data: Record<string, unknown> }[] = [];
  lines.forEach((cells, i) => {
    const input: Record<string, unknown> = {}; let company: string | undefined;
    columns.forEach((name, at) => {
      // Our own export puts an apostrophe before text that a spreadsheet would run as a formula.
      const value = (cells[at] ?? "").trim().replace(/^'(?=[=+\-@])/, ""), f = fields.find((x) => x.name === name);
      if (!f || !value) return;
      if (f.name === "companyId") { const id = companies.get(value.toLowerCase()); if (id) input.companyId = id; else company = value; }
      else if (f.type === "tags") input[f.name] = value.split(/[;,]/).map((t) => t.trim()).filter(Boolean);
      else if (f.type === "money") input[f.name] = Math.round(Number(value) * 100);
      else if (f.type === "number") input[f.name] = Number(value);
      else if (f.type === "select") input[f.name] = f.options!.find((o) => plain(o) === plain(value)) ?? value;
      else input[f.name] = value;
    });
    // Nobody becomes a subscriber through a file that does not say when they agreed.
    if (input.subscription === "subscribed" && !input.consentAt) { errors.push({ row: i + 2, message: "Subscribed needs a date in Marketing consent given" }); return; }
    if (company) input.notes = [input.notes, `Company: ${company}`].filter(Boolean).join("\n");
    try { good.push({ row: i + 2, data: schema.parse({ source: "import", ...input }) as Record<string, unknown> }); }
    catch (e) {
      if (!(e instanceof ZodError)) throw e;
      const issue = e.issues[0], f = fields.find((x) => x.name === issue.path[0]);
      errors.push({ row: i + 2, message: `${f?.label ?? "Row"}: ${f?.name === "name" ? "is missing or too long" : "is not valid"}` });
    }
  });

  const emails = good.flatMap((g) => (g.data.email ? [String(g.data.email)] : []));
  const seen = new Set((await prisma.contact.findMany({ where: { workspaceId, email: { in: emails } }, select: { email: true } })).map((c) => c.email));
  const fresh = good.filter(({ data }) => { if (!data.email) return true; if (seen.has(String(data.email))) return false; seen.add(String(data.email)); return true; });
  const room = ctx.limits.contacts === null ? Infinity : ctx.limits.contacts - (await prisma.contact.count({ where: { workspaceId } }));
  if (fresh.length > room) throw new ApiError(402, `This file adds ${fresh.length} contacts and your plan has room for ${Math.max(0, room)}. Upgrade to add more.`, "plan_limit");

  let created = fresh.length;
  if (!dryRun && fresh.length) {
    created = (await prisma.contact.createMany({ data: fresh.map((f) => ({ ...f.data, workspaceId }) as never), skipDuplicates: true })).count;
    await audit({ workspaceId, userId: ctx.user.id, category: "data", action: "contacts.imported", meta: { created } });
  }
  return { created, existing: good.length - created, failed: errors.length, errors: errors.slice(0, 50), ignored: head.filter((_, i) => !columns[i]), dryRun };
}
