/** Single source of truth for prices, limits and marketing copy. Safe to import from client code. */
export type PlanId = "FREE" | "PRO" | "AGENCY";

export interface PlanLimits {
  /** AI runs per UTC day. Null means no plan quota (abuse rate limits still apply). */
  aiPerDay: number | null;
  strategyPerDay: number | null;
  scheduledPosts: number | null;
  socialAccounts: number | null;
  contacts: number | null;
  workspaces: number;
  seats: number;
  workflows: number | null;
  storageMb: number;
  apiKeys: boolean;
  whiteLabel: boolean;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  FREE: { aiPerDay: 15, strategyPerDay: 2, scheduledPosts: 5, socialAccounts: 2, contacts: 100, workspaces: 1, seats: 1, workflows: 2, storageMb: 100, apiKeys: false, whiteLabel: false },
  PRO: { aiPerDay: null, strategyPerDay: null, scheduledPosts: null, socialAccounts: 10, contacts: null, workspaces: 3, seats: 2, workflows: null, storageMb: 5_000, apiKeys: false, whiteLabel: false },
  AGENCY: { aiPerDay: null, strategyPerDay: null, scheduledPosts: null, socialAccounts: null, contacts: null, workspaces: 25, seats: 5, workflows: null, storageMb: 25_000, apiKeys: true, whiteLabel: true },
};

export const PLANS: Record<PlanId, { name: string; price: number; description: string; features: string[] }> = {
  FREE: {
    name: "Free", price: 0, description: "Find your rhythm",
    features: ["15 AI generations a day", "2 strategy plans a day", "5 scheduled posts", "2 connected accounts", "100 contacts", "Bio page with lead capture"],
  },
  PRO: {
    name: "Pro", price: 19, description: "For creators who publish every week",
    features: ["Unlimited AI generations", "Unlimited scheduling", "10 connected accounts", "Unlimited contacts and automations", "3 workspaces, 2 seats each", "5 GB media library"],
  },
  AGENCY: {
    name: "Agency", price: 49, description: "For teams running several brands",
    features: ["Everything in Pro", "25 client workspaces, 5 seats each", "Client approval role", "Bio pages without GrowAI branding", "API keys", "25 GB media library"],
  },
};

export const withinLimit = (limit: number | null, used: number) => limit === null || used < limit;
