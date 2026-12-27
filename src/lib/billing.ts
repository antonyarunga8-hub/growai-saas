import type Stripe from "stripe";
import { prisma, type Db } from "./prisma";
import { getStripe, planForPrice } from "./stripe";
import { audit } from "./audit";
import { notifyUser } from "./notify";
import type { PlanId } from "./plans";

/** past_due keeps access while Stripe retries the card; Stripe then moves the subscription to unpaid or canceled. */
const ENTITLED = ["active", "trialing", "past_due"];
export function entitlement(status: string, priceId?: string): PlanId {
  return ENTITLED.includes(status) ? planForPrice(priceId) ?? "FREE" : "FREE";
}
const customerId = (c: string | { id: string } | null) => (typeof c === "string" ? c : c?.id);

async function applySubscription(sub: Stripe.Subscription, eventAt: Date, db: Db) {
  const user = await db.user.findUnique({ where: { stripeCustomerId: customerId(sub.customer) ?? "" } });
  if (!user) return;
  const item = sub.items.data[0];
  const plan = entitlement(sub.status, item?.price.id);
  // An old cancelled subscription must not downgrade someone who has since started a new one.
  if (plan === "FREE" && user.stripeSubscriptionId && user.stripeSubscriptionId !== sub.id) return;
  const { count } = await db.user.updateMany({
    where: { id: user.id, OR: [{ subscriptionEventAt: null }, { subscriptionEventAt: { lte: eventAt } }] },
    data: { plan, stripeSubscriptionId: ["canceled", "incomplete_expired"].includes(sub.status) ? null : sub.id, subscriptionStatus: sub.status, currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null, cancelAtPeriodEnd: sub.cancel_at_period_end, subscriptionEventAt: eventAt },
  });
  if (count && user.plan !== plan) {
    await audit({ userId: user.id, category: "billing", action: "plan.changed", meta: { from: user.plan, to: plan, status: sub.status } }, db);
    await notifyUser(user.id, { category: "billing", title: plan === "FREE" ? "Your paid plan has ended" : `You are now on the ${plan === "PRO" ? "Pro" : "Agency"} plan`, href: "/dashboard/settings/billing", key: `plan:${sub.id}:${eventAt.getTime()}` }, db);
  }
}

/** Recording the event and applying it share one transaction: a crash replays it, a duplicate is a no-op. */
export async function handleStripeEvent(event: Stripe.Event) {
  // Fetch outside the transaction; never hold a connection open across a network call.
  let checkoutSub: Stripe.Subscription | undefined;
  if (event.type === "checkout.session.completed" && event.data.object.mode === "subscription" && event.data.object.subscription) {
    checkoutSub = await getStripe().subscriptions.retrieve(event.data.object.subscription as string);
  }
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.stripeEvent.createMany({ data: [{ id: event.id, type: event.type }], skipDuplicates: true });
    if (!count) return false;
    const at = new Date(event.created * 1000);
    switch (event.type) {
      case "checkout.session.completed": if (checkoutSub) await applySubscription(checkoutSub, at, tx); break;
      case "customer.subscription.created": case "customer.subscription.updated": case "customer.subscription.deleted":
        await applySubscription(event.data.object, at, tx); break;
      case "invoice.paid": case "invoice.payment_failed": {
        const inv = event.data.object;
        const user = await tx.user.findUnique({ where: { stripeCustomerId: customerId(inv.customer) ?? "" } });
        if (!user || !inv.id) break;
        const failed = event.type === "invoice.payment_failed";
        const row = { amountCents: failed ? inv.amount_due : inv.amount_paid, currency: inv.currency.toUpperCase(), status: failed ? "failed" : "paid", invoiceUrl: inv.hosted_invoice_url };
        const existing = await tx.payment.findUnique({ where: { stripeInvoiceId: inv.id } });
        // A late "failed" must not overwrite "paid".
        if (!(failed && existing?.status === "paid")) await tx.payment.upsert({ where: { stripeInvoiceId: inv.id }, create: { userId: user.id, stripeInvoiceId: inv.id, ...row }, update: row });
        if (failed) await notifyUser(user.id, { category: "billing", title: "Your payment did not go through", body: "Update your card to keep your plan. We will try again automatically.", href: "/dashboard/settings/billing", key: `invoice:${inv.id}:${event.id}` }, tx);
      }
    }
    return true;
  }, { timeout: 20_000 });
}
