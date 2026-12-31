import { readLimited } from "@/lib/http";
import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { handleStripeEvent } from "@/lib/billing";

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Billing is not configured" }, { status: 503 });
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent((await readLimited(req, 1048576)).toString("utf8"), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  try {
    return NextResponse.json({ received: true, applied: await handleStripeEvent(event) });
  } catch (error) {
    // A 500 makes Stripe deliver the event again.
    console.error(JSON.stringify({ level: "error", scope: "stripe", event: event.id, type: event.type, message: (error as Error).message }));
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
