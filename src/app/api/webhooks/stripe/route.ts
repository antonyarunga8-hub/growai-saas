import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";
export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;
  let event: Stripe.Event;
  try { event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!); }
  catch (err: any) { return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 }); }
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.metadata?.userId && s.metadata?.plan) await prisma.user.update({ where: { id: s.metadata.userId }, data: { plan: s.metadata.plan as any, stripeSubscriptionId: s.subscription as string } });
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      await prisma.user.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { plan: "FREE", stripeSubscriptionId: null } });
      break;
    }
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const priceId = sub.items.data[0]?.price.id;
      const plan = priceId === process.env.STRIPE_PRO_PRICE_ID ? "PRO" : priceId === process.env.STRIPE_AGENCY_PRICE_ID ? "AGENCY" : "FREE";
      await prisma.user.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { plan } });
      break;
    }
  }
  return NextResponse.json({ received: true });
}
