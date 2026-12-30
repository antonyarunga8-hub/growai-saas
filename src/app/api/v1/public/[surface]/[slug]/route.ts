import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { ApiError, notFound } from "@/lib/errors";
import { captureLead, isBot, referrerHost, visitorHash } from "@/lib/public-pages";
import { emitEvent } from "@/lib/automation/events";
import { notifyWorkspace } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";

const person = { name: z.string().trim().min(1, "Tell us your name").max(100), email: z.email().max(320).toLowerCase(), message: z.string().trim().max(1000).optional(), consent: z.boolean().default(false), /** Hidden from people; bots fill it in. */ website: z.string().max(200).optional() };
const body = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("view"), referrer: z.string().max(2000).optional() }),
  z.strictObject({ type: z.literal("click"), targetId: z.string().max(60) }),
  z.strictObject({ type: z.literal("lead"), ...person }),
  z.strictObject({ type: z.literal("order"), productId: z.string().max(60), quantity: z.number().int().min(1).max(100).default(1), ...person }),
]);

async function resolvePage(surface: string, slug: string) {
  if (surface === "bio") { const p = await prisma.bioPage.findUnique({ where: { username: slug, workspace: ACTIVE_WORKSPACE } }); return p?.published ? { workspaceId: p.workspaceId, id: p.id, leads: p.leadCapture, products: p.showProducts } : null; }
  if (surface === "landing") { const p = await prisma.landingPage.findUnique({ where: { slug, workspace: ACTIVE_WORKSPACE } }); return p?.published ? { workspaceId: p.workspaceId, id: p.id, leads: p.leadCapture, products: false, campaignId: p.campaignId } : null; }
  return null;
}
export const POST = publicRoute({ body, rate: [120, 60] }, async ({ req, params, body }) => {
  const page = await resolvePage(params.surface, params.slug);
  if (!page) throw notFound("Page");
  const { workspaceId } = page;
  const track = (type: string, targetId?: string, referrer?: string | null) => prisma.pageEvent.create({ data: { workspaceId, surface: params.surface, type, targetId, visitorHash: visitorHash(req), referrer } });
  if (body.type === "view") { if (!isBot(req)) await track("view", page.id, referrerHost(body.referrer)); return; }
  if (body.type === "click") {
    if (isBot(req)) return;
    const known = body.targetId === "cta" || (await prisma.link.findFirst({ where: { id: body.targetId, bioPageId: page.id } })) || (await prisma.product.findFirst({ where: { id: body.targetId, workspaceId, published: true } }));
    if (known) await track("click", body.targetId);
    return;
  }
  await rateLimit(`lead:${clientIp(req)}`, 8, 3600);
  if (body.website) return; // looks accepted, stores nothing
  const source = `${params.surface === "bio" ? "Bio page" : "Campaign page"} /${params.slug}`;
  if (body.type === "lead") {
    if (!page.leads) throw new ApiError(400, "This page is not collecting details", "invalid");
    await captureLead(workspaceId, { ...body, source });
    await track("lead", page.id);
    return;
  }
  const product = page.products ? await prisma.product.findFirst({ where: { id: body.productId, workspaceId, published: true } }) : null;
  if (!product) throw notFound("Product");
  const contact = await captureLead(workspaceId, { ...body, source });
  // The price comes from the database, never from the visitor.
  const order = await prisma.order.create({ data: { workspaceId, productId: product.id, contactId: contact.id, quantity: body.quantity, amountCents: product.priceCents * body.quantity, source, notes: body.message } });
  await track("order", product.id);
  await notifyWorkspace(workspaceId, { category: "crm", title: `Order request: ${product.name}`, body: `${body.name} (${body.email})`, href: "/dashboard/crm/sales?view=orders" });
  await emitEvent(workspaceId, "order.created", `order:${order.id}`, { orderId: order.id, contactId: contact.id, product: product.name, amount: order.amountCents / 100, source });
});
