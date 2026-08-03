import Stripe from "stripe";
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2025-02-24.acacia" });
export const PLANS = {
  PRO: { name: "Pro", price: 19, priceId: process.env.STRIPE_PRO_PRICE_ID!, features: ["Unlimited AI captions","Unlimited content ideas","Bio page + analytics","Priority support"] },
  AGENCY: { name: "Agency", price: 49, priceId: process.env.STRIPE_AGENCY_PRICE_ID!, features: ["Everything in Pro","Team accounts (5 seats)","White-label bio pages","API access","Custom domain"] },
};
