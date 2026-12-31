import { route } from "@/lib/http";
import { CMS_MODULES, CRM_MODULES, RESOURCES, PLAN_MODULE } from "@/lib/resources/definitions";
import { publicTools } from "@/lib/ai/tools";
import { CAPABILITIES } from "@/lib/social/capabilities";
import { PLATFORMS } from "@/lib/platforms";

/** Everything a client needs to render forms and tables, so the mobile app stays in step with the web. */
export const GET = route({}, async () => ({
  resources: RESOURCES, crm: CRM_MODULES, cms: CMS_MODULES, plan: [PLAN_MODULE], tools: publicTools(), platforms: PLATFORMS,
  capabilities: Object.fromEntries(Object.entries(CAPABILITIES).map(([k, { env: _e, ...c }]) => [k, c])),
}));
