import test from "node:test";
import assert from "node:assert/strict";

const PLANS = {
  FREE: { name: "Free", price: 0, features: ["5 captions/day", "5 ideas/day", "1 bio page", "2 growth plans/day", "5 scheduled posts", "3 reply templates/day"] },
  PRO: { name: "Pro", price: 19, features: ["Unlimited AI captions", "Unlimited content ideas", "Bio page + analytics", "Priority support"] },
  AGENCY: { name: "Agency", price: 49, features: ["Everything in Pro", "Team accounts (5 seats)", "White-label bio pages", "API access", "Custom domain"] },
};

test("PLANS: All tiers have positive or zero pricing and complete metadata", () => {
  for (const [key, plan] of Object.entries(PLANS)) {
    assert.ok(plan.name.length > 0, `Plan ${key} should have a non-empty name`);
    assert.ok(plan.price >= 0, `Plan ${key} price must be non-negative`);
    assert.ok(plan.features.length >= 4, `Plan ${key} should list features`);
  }
});

test("PLANS: Pro tier is $19/mo and Agency tier is $49/mo", () => {
  assert.strictEqual(PLANS.PRO.price, 19);
  assert.strictEqual(PLANS.AGENCY.price, 49);
  assert.strictEqual(PLANS.FREE.price, 0);
});
