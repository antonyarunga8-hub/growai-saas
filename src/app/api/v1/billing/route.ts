import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notConfigured } from "@/lib/errors";
import { billingConfigured, getStripe, priceFor } from "@/lib/stripe";
import { appUrl } from "@/lib/email";

export const GET = route({}, async ({ ctx: { user } }) => ({
  configured: billingConfigured(), plan: user.plan, status: user.subscriptionStatus, currentPeriodEnd: user.currentPeriodEnd, cancelAtPeriodEnd: user.cancelAtPeriodEnd, hasAccount: Boolean(user.stripeCustomerId),
  payments: await prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 24 }),
}));
export const POST = route({ rate: [20, 600], body: z.discriminatedUnion("action", [z.strictObject({ action: z.literal("checkout"), plan: z.enum(["PRO", "AGENCY"]) }), z.strictObject({ action: z.literal("portal") })]) }, async ({ ctx: { user }, body }) => {
  if (!billingConfigured()) throw notConfigured("Billing");
  const stripe = getStripe();
  const portal = async (customer: string) => ({ url: (await stripe.billingPortal.sessions.create({ customer, return_url: appUrl("/dashboard/settings/billing") })).url });
  if (body.action === "portal") {
    if (!user.stripeCustomerId) throw new ApiError(400, "You do not have a paid plan yet", "invalid");
    return portal(user.stripeCustomerId);
  }
  // Plan changes go through the portal; a second checkout would create a second subscription.
  if (user.stripeCustomerId && user.stripeSubscriptionId) return portal(user.stripeCustomerId);
  let customer = user.stripeCustomerId;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email ?? undefined, name: user.name ?? undefined, metadata: { userId: user.id } }, { idempotencyKey: `customer:${user.id}` })).id;
    await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer } });
  }
  const session = await stripe.checkout.sessions.create({
    customer, mode: "subscription", line_items: [{ price: priceFor(body.plan), quantity: 1 }], client_reference_id: user.id,
    success_url: appUrl("/dashboard/settings/billing?checkout=success"), cancel_url: appUrl("/pricing"), metadata: { userId: user.id }, subscription_data: { metadata: { userId: user.id } },
  });
  return { url: session.url };
});
