import Stripe from "stripe";
import { notConfigured } from "./errors";
import type { PlanId } from "./plans";

export const billingConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRO_PRICE_ID && process.env.STRIPE_AGENCY_PRICE_ID);
let client: Stripe | undefined;
export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw notConfigured("Billing");
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2025-02-24.acacia" }));
}
export const priceFor = (plan: "PRO" | "AGENCY") => (plan === "PRO" ? process.env.STRIPE_PRO_PRICE_ID : process.env.STRIPE_AGENCY_PRICE_ID);
export const planForPrice = (id?: string): PlanId | null => (!id ? null : id === process.env.STRIPE_PRO_PRICE_ID ? "PRO" : id === process.env.STRIPE_AGENCY_PRICE_ID ? "AGENCY" : null);
