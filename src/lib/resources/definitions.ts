import { PLATFORMS } from "../platforms";

/**
 * Declarative entity definitions. Validation, tenant scoping, REST endpoints, the web UI and the
 * Flutter UI are all derived from these, so the two clients cannot drift from the API.
 * Safe to import from client code.
 */
export type FieldType = "text" | "long" | "number" | "money" | "date" | "select" | "tags" | "relation" | "url" | "email" | "bool";
export interface Field {
  name: string; label: string; type: FieldType;
  required?: boolean; options?: readonly string[]; default?: unknown; help?: string;
  relation?: { resource: string; as: string; label: string };
  /** Shown as a table column. */
  list?: boolean;
  /** Computed by the server. */
  readOnly?: boolean;
  min?: number; max?: number;
}
export interface ResourceDef {
  key: string; model: string; label: string; plural: string;
  title: string; search: string[]; fields: Field[];
  /** Select field used for board columns. */
  board?: string;
  sort?: string;
  clientVisible?: boolean;
  /** Keeps the previous version of a record on every edit, so it can be restored. */
  revisions?: boolean;
  empty: string;
}

const text = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "text", ...o });
const long = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "long", ...o });
const select = (name: string, label: string, options: readonly string[], o: Partial<Field> = {}): Field => ({ name, label, type: "select", options, default: o.required === false ? undefined : options[0], ...o });
const optional = (name: string, label: string, options: readonly string[], o: Partial<Field> = {}) => select(name, label, options, { ...o, required: false });
const date = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "date", ...o });
const money = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "money", default: 0, min: 0, max: 2_000_000_000, ...o });
const tags = (name = "tags", label = "Tags", o: Partial<Field> = {}): Field => ({ name, label, type: "tags", default: [], ...o });
const url = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "url", ...o });
const bool = (name: string, label: string, o: Partial<Field> = {}): Field => ({ name, label, type: "bool", default: false, ...o });
const rel = (name: string, label: string, resource: string, labelField: string, o: Partial<Field> = {}): Field =>
  ({ name, label, type: "relation", relation: { resource, as: name.replace(/Id$/, ""), label: labelField }, ...o });

const contact = rel("contactId", "Contact", "contacts", "name");
const company = rel("companyId", "Company", "companies", "name");
const campaign = rel("campaignId", "Campaign", "campaigns", "name");
const quarter = rel("quarterId", "Plan", "quarters", "name");
const deal = rel("dealId", "Deal", "deals", "title");

export const STAGES = ["new", "contacted", "proposal", "negotiation", "won", "lost"] as const;
export const CONTACT_STAGES = ["lead", "follower", "prospect", "customer", "advocate", "inactive"] as const;
export const CONTACT_KINDS = ["person", "creator", "influencer", "partner"] as const;
export const LOYALTY = ["new", "engaged", "loyal", "champion"] as const;
export const OBJECTIVE_METRICS = ["posts_published", "followers_gained", "engagements", "leads", "orders", "revenue"] as const;

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries(([
  {
    key: "contacts", model: "contact", label: "Contact", plural: "Contacts", title: "name", search: ["name", "email", "handle"], board: "stage",
    empty: "People you add here, and leads from your bio and campaign pages, share one record across every CRM module.",
    fields: [
      text("name", "Name", { required: true, list: true }), { name: "email", label: "Email", type: "email", list: true }, text("phone", "Phone"),
      select("stage", "Stage", CONTACT_STAGES, { list: true }), select("loyalty", "Community loyalty", LOYALTY, { list: true }),
      optional("platform", "Main platform", PLATFORMS), text("handle", "Handle"),
      select("kind", "Type", CONTACT_KINDS), text("source", "Source", { default: "manual", list: true }), company, tags("tags", "Tags", { list: true }),
      select("subscription", "Newsletter", ["none", "subscribed", "unsubscribed"]), { name: "audienceSize", label: "Audience size", type: "number", min: 0, max: 2_000_000_000, help: "For creators and influencers. Enter the figure they gave you." }, { name: "rateCents", label: "Rate per post", type: "money", default: 0, min: 0, max: 2_000_000_000 },
      date("lastContactedAt", "Last contacted"), date("consentAt", "Marketing consent given", { help: "Record when this person agreed to be contacted." }), long("notes", "Notes"),
    ],
  },
  {
    key: "companies", model: "company", label: "Company", plural: "Companies", title: "name", search: ["name", "industry", "website"],
    empty: "Add a brand you would like to work with, or a client you already serve.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("kind", "Type", ["BRAND", "CLIENT", "PARTNER", "OTHER"], { list: true }),
      select("status", "Status", ["prospect", "active", "paused", "past"], { list: true }), text("industry", "Industry", { list: true }),
      url("website", "Website"), tags(), long("notes", "Notes"),
    ],
  },
  {
    key: "deals", model: "deal", label: "Deal", plural: "Deals", title: "title", search: ["title", "terms"], board: "stage",
    empty: "Track an opportunity from first contact to signed.",
    fields: [
      text("title", "Title", { required: true, list: true }), select("pipeline", "Pipeline", ["SALES", "PARTNERSHIP", "INFLUENCER"]),
      select("stage", "Stage", STAGES, { list: true }), money("valueCents", "Value", { list: true }), date("expectedClose", "Expected close", { list: true }),
      { ...company, list: true }, contact, campaign, rel("productId", "Product", "products", "name"), text("source", "Source"),
      url("contractUrl", "Contract link"), long("terms", "Terms and negotiation notes"), date("closedAt", "Closed", { readOnly: true }),
    ],
  },
  {
    key: "activities", model: "activity", label: "Activity", plural: "Activity", title: "body", search: ["body"], sort: "occurredAt",
    empty: "Log calls, emails, meetings and notes to build a relationship history.",
    fields: [
      select("type", "Type", ["note", "email", "call", "meeting", "message"], { list: true }), long("body", "What happened", { required: true, list: true }),
      date("occurredAt", "When", { list: true }), { ...contact, list: true }, { ...company, list: true }, deal, campaign,
    ],
  },
  {
    key: "tasks", model: "task", label: "Task", plural: "Tasks", title: "title", search: ["title", "notes"], board: "status", sort: "dueAt",
    empty: "Follow-ups and to-dos appear here. Set a reminder and GrowAI will notify you.",
    fields: [
      text("title", "Task", { required: true, list: true }), select("status", "Status", ["open", "done"], { list: true }),
      select("priority", "Priority", ["normal", "high", "low"], { list: true }), date("dueAt", "Due", { list: true }), date("remindAt", "Remind me"),
      rel("assigneeId", "Assignee", "members", "name"), contact, company, deal, campaign, long("notes", "Notes"),
    ],
  },
  {
    key: "segments", model: "segment", label: "Segment", plural: "Segments", title: "name", search: ["name"],
    empty: "Group contacts by rules. Membership updates itself as contacts change.",
    fields: [
      text("name", "Name", { required: true, list: true }), text("description", "Description", { list: true }), optional("stage", "Stage is", CONTACT_STAGES, { list: true }),
      optional("loyalty", "Loyalty is", LOYALTY, { list: true }), optional("platform", "Platform is", PLATFORMS), text("source", "Source is"), text("tag", "Has tag", { list: true }),
      { name: "inactiveDays", label: "Not contacted for (days)", type: "number", min: 1, max: 3650 },
    ],
  },
  {
    key: "campaigns", model: "campaign", label: "Campaign", revisions: true, plural: "Campaigns", title: "name", search: ["name", "objective"], board: "status",
    empty: "A campaign ties posts, deliverables, budget, deals and orders to one objective.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("status", "Status", ["planning", "active", "paused", "completed"], { list: true }),
      text("objective", "Objective", { list: true }), long("brief", "Brief"), money("budgetCents", "Budget", { list: true }), money("spentCents", "Spent", { list: true }),
      optional("kpiMetric", "KPI", OBJECTIVE_METRICS), { name: "kpiTarget", label: "KPI target", type: "number", min: 0, max: 2_000_000_000 },
      date("startsAt", "Starts"), date("endsAt", "Ends", { list: true }), tags("collaborators", "Collaborators"), company,
    ],
  },
  {
    key: "deliverables", model: "deliverable", label: "Deliverable", plural: "Deliverables", title: "title", search: ["title"], board: "status", sort: "dueAt", clientVisible: true,
    empty: "List what you have promised to a brand or campaign, with due dates.",
    fields: [
      text("title", "Title", { required: true, list: true }), select("status", "Status", ["todo", "in_progress", "in_review", "approved", "delivered"], { list: true }),
      date("dueAt", "Due", { list: true }), { ...campaign, list: true }, deal, rel("contentItemId", "Content", "content", "title"), url("url", "Delivered link"), long("notes", "Notes"),
    ],
  },
  {
    key: "support-requests", model: "supportRequest", label: "Support request", plural: "Support requests", title: "subject", search: ["subject", "description"], board: "status",
    empty: "Questions and problems raised by your community.",
    fields: [
      text("subject", "Subject", { required: true, list: true }), select("status", "Status", ["open", "waiting", "resolved"], { list: true }),
      select("priority", "Priority", ["normal", "high", "low"], { list: true }), { ...contact, list: true }, long("description", "Details"),
    ],
  },
  {
    key: "products", model: "product", label: "Product", plural: "Products & services", title: "name", search: ["name"],
    empty: "Add something you sell. Published items appear on your bio page.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("type", "Type", ["digital", "service", "physical"], { list: true }), money("priceCents", "Price", { list: true }),
      bool("published", "Show on bio page", { list: true }), long("description", "Description"), url("imageUrl", "Image link"),
      url("checkoutUrl", "Checkout link", { help: "Your own payment page. Without one, visitors can send an order request instead." }),
    ],
  },
  {
    key: "orders", model: "order", label: "Order", plural: "Orders", title: "id", search: ["notes", "source"], board: "status",
    empty: "Order requests from your bio page land here. Record payment once you have received it.",
    fields: [
      { ...rel("productId", "Product", "products", "name"), list: true }, { ...contact, list: true }, money("amountCents", "Amount", { list: true }),
      { name: "quantity", label: "Quantity", type: "number", default: 1, min: 1, max: 100000 }, select("status", "Status", ["pending", "paid", "fulfilled", "refunded", "cancelled"], { list: true }),
      text("source", "Source", { default: "manual", list: true }), campaign, rel("affiliateLinkId", "Affiliate", "affiliates", "name"), date("paidAt", "Paid", { readOnly: true }), long("notes", "Notes"),
    ],
  },
  {
    key: "affiliates", model: "affiliateLink", label: "Affiliate link", plural: "Affiliates", title: "name", search: ["name", "code"],
    empty: "Give partners a tracked link. Orders you attribute to it accrue commission.",
    fields: [
      text("name", "Partner or link name", { required: true, list: true }), text("code", "Code", { readOnly: true, list: true }), url("destinationUrl", "Destination", { required: true }),
      { name: "commissionBps", label: "Commission (basis points)", type: "number", default: 1000, min: 0, max: 10000, help: "1000 = 10%", list: true },
      { name: "clicks", label: "Clicks", type: "number", readOnly: true, list: true }, bool("active", "Active", { default: true, list: true }), contact,
    ],
  },
  {
    key: "content", model: "contentItem", label: "Content", plural: "Content", title: "title", search: ["title", "body"], board: "status", sort: "updatedAt", clientVisible: true,
    empty: "Draft once, keep every version, and send it for approval before it is scheduled.",
    fields: [
      text("title", "Title", { required: true, list: true }), long("body", "Body", { max: 50000 }), select("status", "Status", ["draft", "in_review", "changes_requested", "approved", "published", "archived"], { readOnly: true, list: true }),
      optional("platform", "Platform", PLATFORMS, { list: true }), text("format", "Format"), text("category", "Category", { list: true }), tags(), campaign,
      { name: "version", label: "Version", type: "number", readOnly: true, list: true }, long("reviewNote", "Review note", { readOnly: true }),
    ],
  },
  {
    key: "knowledge", model: "knowledgeDoc", label: "Document", revisions: true, plural: "Knowledge", title: "title", search: ["title", "body"],
    empty: "Brand voice, rules and strategy. Documents marked for AI use shape everything GrowAI writes for you.",
    fields: [
      text("title", "Title", { required: true, list: true }), select("kind", "Type", ["guideline", "brand_voice", "preference", "strategy", "instruction", "help_article"], { list: true }),
      text("category", "Category", { list: true }), bool("published", "Publish as a help page", { list: true, help: "Anyone with the link can read it at /docs/your-address." }), text("slug", "Page address", { help: "Needed to publish. Lowercase letters, numbers and dashes." }),
      bool("useInAi", "Use in AI generations", { default: true, list: true }), long("body", "Body", { required: true, max: 20000 }),
    ],
  },
  {
    key: "templates", model: "template", label: "Template", revisions: true, plural: "Templates", title: "name", search: ["name", "body"],
    empty: "Reusable captions, frameworks and replies. Use {{placeholders}} for the parts that change.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("kind", "Type", ["caption", "campaign", "framework", "workflow", "reply"], { list: true }),
      optional("platform", "Platform", PLATFORMS, { list: true }), long("body", "Body", { required: true, max: 20000 }),
    ],
  },
  {
    key: "landing-pages", model: "landingPage", label: "Campaign page", revisions: true, plural: "Campaign pages", title: "headline", search: ["headline", "slug"],
    empty: "Publish a focused page for a campaign at /c/your-slug, with optional lead capture.",
    fields: [
      text("headline", "Headline", { required: true, list: true }), text("slug", "Address", { required: true, list: true, help: "Lowercase letters, numbers and dashes" }), long("body", "Body"),
      text("ctaLabel", "Button label"), url("ctaUrl", "Button link"), bool("leadCapture", "Collect leads", { list: true }), bool("published", "Published", { list: true }), campaign,
    ],
  },
  {
    key: "objectives", model: "objective", label: "Objective", plural: "Objectives", title: "title", search: ["title"], sort: "endsAt",
    empty: "Set a measurable target. Progress is computed from your real activity.",
    fields: [
      text("title", "Objective", { required: true, list: true }), select("metric", "Measured by", OBJECTIVE_METRICS, { list: true }), { name: "target", label: "Target", type: "number", required: true, min: 1, max: 2_000_000_000, list: true, help: "Whole units; for revenue, whole currency units." },
      date("startsAt", "Starts", { required: true, list: true }), date("endsAt", "Ends", { required: true, list: true }),
    ],
  },
  {
    key: "competitors", model: "competitor", label: "Competitor", plural: "Competitors", title: "name", search: ["name", "handle"],
    empty: "Track public accounts in your niche. YouTube channels update automatically; record others by hand.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("platform", "Platform", PLATFORMS, { list: true }), text("handle", "Handle or channel ID", { required: true, list: true }),
      url("url", "Profile link"), long("positioning", "Positioning", { list: true }), long("notes", "Notes"),
    ],
  },
  {
    key: "quarters", model: "marketingQuarter", label: "90-day plan", plural: "90-day plans", title: "name", search: ["name", "goal"], sort: "startsAt",
    empty: "Thirteen weeks of marketing with a goal, pillars, channels and a brief for every post.",
    fields: [
      text("name", "Name", { required: true, list: true }), select("status", "Status", ["draft", "active", "completed", "archived"], { list: true }),
      date("startsAt", "Starts", { required: true, list: true, help: "Plans start on a Monday. Other days move back to the Monday before." }),
      long("goal", "What should these 90 days achieve?", { list: true }), long("summary", "Approach"), money("budgetCents", "Budget", { list: true }),
    ],
  },
  {
    key: "pillars", model: "contentPillar", label: "Content pillar", plural: "Content pillars", title: "name", search: ["name"],
    empty: "Three to five themes you return to every week.",
    fields: [
      text("name", "Pillar", { required: true, list: true }), long("purpose", "What it does for your audience", { list: true }),
      { name: "weight", label: "Share of posts", type: "number", default: 1, min: 1, max: 10, list: true, help: "Relative: a pillar with 2 gets twice the posts of a pillar with 1." }, { ...quarter, required: true, list: true },
    ],
  },
  {
    key: "channels", model: "channelStrategy", label: "Channel", plural: "Channel strategies", title: "platform", search: ["platform", "objective"],
    empty: "Decide what each network is for and how often you can post there.",
    fields: [
      select("platform", "Platform", PLATFORMS, { required: true, list: true }), long("objective", "What this channel is for", { list: true }),
      { name: "postsPerWeek", label: "Posts per week", type: "number", default: 2, min: 1, max: 21, list: true }, tags("formats", "Formats", { list: true }), long("notes", "Notes"), { ...quarter, required: true, list: true },
    ],
  },
  {
    key: "briefs", model: "contentBrief", label: "Content brief", plural: "Content briefs", title: "title", search: ["title", "brief", "caption"], sort: "plannedFor",
    empty: "One brief per planned post: what it says, how it looks and what it asks for.",
    fields: [
      text("title", "Title", { required: true, list: true }), date("plannedFor", "Planned for", { required: true, list: true }), select("platform", "Platform", PLATFORMS, { list: true }), text("format", "Format", { list: true }),
      { ...rel("pillarId", "Pillar", "pillars", "name"), list: true }, campaign, rel("segmentId", "Audience", "segments", "name"), rel("assigneeId", "Assigned to", "members", "name"),
      long("brief", "Brief"), long("caption", "Caption"), long("creativeDirection", "Creative direction"), text("hashtags", "Hashtags", { max: 1000 }), text("callToAction", "Call to action"), quarter,
      { ...rel("contentItemId", "Draft", "content", "title"), readOnly: true },
    ],
  },
] satisfies ResourceDef[]).map((r) => [r.key, r]));

export interface ModuleView { label: string; resource: string; filter?: Record<string, string>; preferBoard?: boolean }
export interface ModuleDef { key: string; title: string; summary: string; views: ModuleView[] }

const view = (label: string, resource: string, filter?: Record<string, string>, preferBoard?: boolean): ModuleView => ({ label, resource, filter, preferBoard });

/** Modules are lenses over shared records: a sponsor contact in Partnerships is the same row as in Sales. */
export const CRM_MODULES: ModuleDef[] = [
  { key: "creator", title: "Audience", summary: "Who follows, buys and advocates, and when you last spoke.", views: [view("Contacts", "contacts"), view("Segments", "segments"), view("Follow-ups", "tasks", { status: "open" }), view("Interactions", "activities")] },
  { key: "partnerships", title: "Brands & partnerships", summary: "Sponsorships from first pitch to signed deliverable.", views: [view("Pipeline", "deals", { pipeline: "PARTNERSHIP" }, true), view("Brands", "companies", { kind: "BRAND" }), view("Deliverables", "deliverables"), view("History", "activities")] },
  { key: "campaigns", title: "Campaigns", summary: "Briefs, budgets, deadlines and results in one place.", views: [view("Campaigns", "campaigns"), view("Deliverables", "deliverables", undefined, true), view("Tasks", "tasks")] },
  { key: "community", title: "Community", summary: "Support, loyalty and the people who keep showing up.", views: [view("Support", "support-requests", undefined, true), view("Members", "contacts"), view("Segments", "segments")] },
  { key: "sales", title: "Sales", summary: "Leads, deals, orders and the revenue they produce.", views: [view("Pipeline", "deals", { pipeline: "SALES" }, true), view("Leads", "contacts", { stage: "lead" }), view("Prospects", "contacts", { stage: "prospect" }), view("Orders", "orders"), view("Products & services", "products"), view("Affiliate links", "affiliates")] },
  { key: "customers", title: "Customers & subscribers", summary: "People who bought or asked to hear from you.", views: [view("Customers", "contacts", { stage: "customer" }), view("Subscribers", "contacts", { subscription: "subscribed" }), view("Orders", "orders"), view("Unsubscribed", "contacts", { subscription: "unsubscribed" })] },
  { key: "influencers", title: "Influencers", summary: "Creators you work with, their rates and what they owe you.", views: [view("Influencers", "contacts", { kind: "influencer" }), view("Outreach", "deals", { pipeline: "INFLUENCER" }, true), view("Creators", "contacts", { kind: "creator" }), view("Deliverables", "deliverables"), view("History", "activities")] },
  { key: "agency", title: "Agency", summary: "Clients, their workspaces and the people assigned to them.", views: [view("Clients", "companies", { kind: "CLIENT" }), view("Deliverables", "deliverables"), view("Tasks", "tasks")] },
];
export const CMS_MODULES: ModuleDef[] = [
  { key: "content", title: "Content", summary: "Drafts, versions and approvals.", views: [view("All content", "content"), view("In review", "content", { status: "in_review" })] },
  { key: "campaign-pages", title: "Campaign pages", summary: "Briefs, deliverables and public landing pages.", views: [view("Landing pages", "landing-pages"), view("Briefs", "campaigns"), view("Deliverables", "deliverables")] },
  { key: "knowledge", title: "Knowledge", summary: "What the AI should know about your brand.", views: [view("Documents", "knowledge"), view("Help pages", "knowledge", { kind: "help_article" })] },
  { key: "templates", title: "Templates", summary: "Structures worth reusing.", views: [view("Templates", "templates")] },
];
/** The editable parts of a 90-day plan. */
export const PLAN_MODULE: ModuleDef = { key: "plan", title: "90-day plan", summary: "Pillars, channels and briefs.", views: [view("Briefs", "briefs"), view("Pillars", "pillars"), view("Channels", "channels"), view("Audiences", "segments"), view("Campaigns", "campaigns"), view("Tasks", "tasks"), view("All plans", "quarters")] };
