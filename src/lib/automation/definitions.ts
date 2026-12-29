import { z } from "zod";
import { CONTACT_STAGES } from "../resources/definitions";
import { findCapability } from "../ai/team";

export const TRIGGERS = {
  "lead.created": { label: "A new lead arrives", fields: ["name", "email", "source"] },
  "order.created": { label: "An order is requested", fields: ["product", "amount", "source"] },
  "contact.stage_changed": { label: "A contact moves to another stage", fields: ["name", "email", "from", "to"] },
  "task.overdue": { label: "A task is overdue", fields: ["title", "dueAt"] },
  "task.completed": { label: "A task is completed", fields: ["title"] },
  "webhook.received": { label: "Another app sends a webhook", fields: ["source", "event", "name", "email"] },
  "deal.won": { label: "A deal is won", fields: ["title", "value", "pipeline"] },
  "content.submitted": { label: "Content is sent for review", fields: ["title", "platform"] },
  "content.approved": { label: "Content is approved", fields: ["title", "platform"] },
  "post.published": { label: "A post is published", fields: ["title", "platform"] },
  "post.failed": { label: "Publishing fails", fields: ["title", "platform", "error"] },
  "campaign.deadline": { label: "A campaign ends within 3 days", fields: ["name", "endsAt"] },
  "posting.inconsistent": { label: "You fall behind your weekly posting target", fields: ["published", "target"] },
  "conversation.negative": { label: "A negative message arrives", fields: ["participant", "platform"] },
  "schedule.daily": { label: "Every day", fields: ["date"] },
  "schedule.weekly": { label: "Every Monday", fields: ["date"] },
} as const satisfies Record<string, { label: string; fields: readonly string[] }>;
export type Trigger = keyof typeof TRIGGERS;

export const OPERATORS = ["equals", "not_equals", "contains", "greater_than", "less_than"] as const;
export const conditionSchema = z.strictObject({ field: z.string().max(40), op: z.enum(OPERATORS), value: z.string().max(200) });

const line = z.string().trim().min(1).max(300);
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("notify"), title: line, body: z.string().max(1000).optional() }),
  z.strictObject({ type: z.literal("create_task"), title: line, dueInDays: z.number().int().min(0).max(365).default(2) }),
  z.strictObject({ type: z.literal("email_team"), subject: line, body: z.string().trim().min(1).max(2000) }),
  z.strictObject({ type: z.literal("tag_contact"), tag: z.string().trim().min(1).max(60) }),
  z.strictObject({ type: z.literal("set_contact_stage"), stage: z.enum(CONTACT_STAGES) }),
  z.strictObject({ type: z.literal("add_contact"), stage: z.enum(CONTACT_STAGES).default("lead"), tag: z.string().trim().max(60).optional() }),
  z.strictObject({ type: z.literal("wait"), days: z.number().int().min(1).max(90) }),
  z.strictObject({ type: z.literal("ask_team"), role: z.string().max(40), capability: z.string().max(40), assignment: z.string().max(2000).optional() }).refine((a) => findCapability(a.role, a.capability), "Choose a team member and a skill"),
  z.strictObject({ type: z.literal("webhook"), endpointId: z.string().min(1, "Choose a webhook").max(60) }),
  z.strictObject({ type: z.literal("generate_report"), report: z.enum(["weekly", "monthly", "content", "audience", "engagement", "monetization", "crm"]) }),
  z.strictObject({ type: z.literal("suggest_content"), topic: z.string().max(300).optional() }),
]);
export type WorkflowAction = z.infer<typeof actionSchema>;
export type WorkflowCondition = z.infer<typeof conditionSchema>;
export const ACTION_LABELS: Record<WorkflowAction["type"], string> = {
  notify: "Notify the team", create_task: "Create a task", email_team: "Email owners and admins",
  tag_contact: "Tag the contact", generate_report: "Generate a report", suggest_content: "Draft content ideas with AI",
  set_contact_stage: "Move the contact to a stage", add_contact: "Add the person as a contact", wait: "Wait", ask_team: "Assign to the AI team", webhook: "Send a webhook",
};

export const workflowSchema = z.strictObject({
  name: line, trigger: z.enum(Object.keys(TRIGGERS) as [Trigger, ...Trigger[]]),
  conditions: z.array(conditionSchema).max(10).default([]), actions: z.array(actionSchema).min(1, "Add at least one action").max(10),
  enabled: z.boolean().default(true), requireApproval: z.boolean().default(false),
});

export const RECIPES: z.input<typeof workflowSchema>[] = [
  { name: "Follow up with new leads", trigger: "lead.created", actions: [{ type: "create_task", title: "Follow up with {{name}}", dueInDays: 2 }, { type: "notify", title: "New lead: {{name}}" }] },
  { name: "Alert me when publishing fails", trigger: "post.failed", actions: [{ type: "notify", title: "{{platform}} post failed", body: "{{error}}" }, { type: "create_task", title: "Fix and retry: {{title}}", dueInDays: 0 }] },
  { name: "Weekly performance report", trigger: "schedule.weekly", actions: [{ type: "generate_report", report: "weekly" }] },
  { name: "Suggest ideas when I fall behind", trigger: "posting.inconsistent", actions: [{ type: "suggest_content" }, { type: "notify", title: "You have published {{published}} of {{target}} posts this week" }] },
  { name: "Follow up twice with new leads", trigger: "lead.created", actions: [{ type: "create_task", title: "Say hello to {{name}}", dueInDays: 0 }, { type: "wait", days: 3 }, { type: "create_task", title: "Check in with {{name}}", dueInDays: 1 }] },
  { name: "Weekly plan from the AI director", trigger: "schedule.weekly", actions: [{ type: "ask_team", role: "director", capability: "direct_week" }] },
  { name: "Tell the team when a task is overdue", trigger: "task.overdue", actions: [{ type: "notify", title: "Overdue: {{title}}" }] },
  { name: "Campaign deadline check", trigger: "campaign.deadline", actions: [{ type: "create_task", title: "Wrap up {{name}}", dueInDays: 1 }] },
];

export const fill = (template: string, payload: Record<string, unknown>) =>
  template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => (payload[key] == null ? "" : String(payload[key])));

export const matches = (conditions: WorkflowCondition[], payload: Record<string, unknown>) =>
  conditions.every(({ field, op, value }) => {
    const actual = payload[field];
    const [a, b] = [String(actual ?? "").toLowerCase(), value.toLowerCase()];
    switch (op) {
      case "equals": return a === b;
      case "not_equals": return a !== b;
      case "contains": return a.includes(b);
      case "greater_than": return Number(actual) > Number(value);
      case "less_than": return Number(actual) < Number(value);
    }
  });
