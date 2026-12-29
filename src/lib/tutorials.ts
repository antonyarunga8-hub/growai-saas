/** Guided tours, shown on the web beside the real screen and in the mobile app as steps with a button that opens it. */
export interface TourStep { title: string; body: string; /** Said instead of body in the phone app, where the layout differs. */ mobile?: string; /** The screen this step is about. */ href?: string; /** What to outline there, by data-tour name. */ target?: string }
export type Fact = "brand" | "accounts" | "drafts" | "posts" | "published" | "media" | "contacts" | "deals" | "campaigns" | "plans" | "briefs" | "assignments" | "workflows" | "metrics" | "mfa";
export interface Tutorial { id: string; title: string; summary: string; href: string; /** Checked against real records, so finishing the tour never pretends the work is done. */ goal?: { fact: Fact; label: string }; note?: string; steps: TourStep[] }

const nav = (href: string) => `nav:${href}`;
export const TUTORIALS: Tutorial[] = [
  { id: "welcome", title: "Find your way around", summary: "What each area is for, in two minutes.", href: "/dashboard", goal: { fact: "brand", label: "Describe your brand in Settings" }, steps: [
    { title: "Home shows what needs you", body: "Posts ready to publish, follow-ups and objectives. Every number comes from your own records, so a new workspace shows zeros.", href: "/dashboard", target: "page-title" },
    { title: "The menu follows the work", body: "Create holds writing and media. Grow holds the plan, the AI team and results. Relationships is your CRM.", mobile: "The bar at the bottom holds what you use daily. More holds the plan, the AI team, your CRM, media and settings.", target: nav("/dashboard/plan") },
    { title: "Each workspace is separate", body: "Brands and clients get their own workspace, with their own people and data. Switch between them here.", mobile: "Brands and clients get their own workspace, with their own people and data. Switch between them in Settings.", target: "workspace" },
    { title: "Tell GrowAI about your brand", body: "Your niche, audience and voice go into every AI suggestion. It is the most useful thing to fill in first.", href: "/dashboard/settings/workspace", target: "page-tabs" },
    { title: "Help is on every screen", body: "The question mark opens the tours for the screen you are on. You can stop a tour at any time and continue later.", mobile: "The question mark at the top opens the tour for that screen. You can stop at any time and continue later under More, Guided tours.", target: "help" },
  ] },
  { id: "dashboard", title: "Read your dashboard", summary: "What the figures mean and where they come from.", href: "/dashboard", goal: { fact: "posts", label: "Schedule or publish a post" }, steps: [
    { title: "Four figures for 30 days", body: "Posts, followers, contacts and revenue. A dash means nothing has been measured yet, which is not the same as zero.", href: "/dashboard", target: "page-title" },
    { title: "What to do next", body: "Suggestions here follow fixed rules applied to your records, and each says why it appears.", href: "/dashboard" },
    { title: "Start from here", body: "Write something opens the studio. Schedule a post opens the calendar.", href: "/dashboard", target: "page-actions" },
    { title: "Notifications", body: "Approvals, failed posts and new leads arrive here. Choose which ones also reach you by email in Settings.", target: "bell" },
  ] },
  { id: "ai-team", title: "Work with the AI marketing team", summary: "Assign work, review it, stay in charge.", href: "/dashboard/team", goal: { fact: "assignments", label: "Give the team its first assignment" }, note: "The team needs an AI provider to be set up on this server.", steps: [
    { title: "Eleven roles", body: "Each role has a few skills and a short list of things it may propose. It cannot do anything else.", href: "/dashboard/team", target: "page-title" },
    { title: "Assign work", body: "Choose a role and a skill, and add details if you like. The work runs on the server, so you can leave the page.", href: "/dashboard/team" },
    { title: "Review before anything happens", body: "A finished assignment lists proposals. Tick the ones you want. Only those are carried out, and each shows its real result.", href: "/dashboard/team" },
    { title: "Who can approve what", body: "Editors can approve drafts and tasks. Replies, campaigns, budgets and schedules need someone who can approve.", href: "/dashboard/team" },
    { title: "Settings for each role", body: "Switch a role off, give it standing instructions, or let it save drafts without asking. Replies and spending always wait for you.", href: "/dashboard/team", target: "page-tabs" },
  ] },
  { id: "plan", title: "Plan 90 days of marketing", summary: "From goal to thirteen weeks of briefs.", href: "/dashboard/plan", goal: { fact: "briefs", label: "Lay out your first briefs" }, steps: [
    { title: "One plan, thirteen weeks", body: "A plan starts on a Monday. Give it a goal and, if you have one, a budget.", href: "/dashboard/plan", target: "page-actions" },
    { title: "Pillars and channels", body: "Pillars are the themes you return to; a higher weight means more posts. Channels say what each network is for and how often you post.", href: "/dashboard/plan" },
    { title: "Lay out the calendar", body: "GrowAI spreads empty briefs over the weeks to match your channels. Weeks that already have briefs are left alone.", href: "/dashboard/plan" },
    { title: "From brief to post", body: "Open a brief to write its draft, send it for review and schedule it. Its stage always follows the real draft and post.", href: "/dashboard/plan" },
    { title: "Review each week", body: "When a week ends, its review is filed with measured results. Add what you learned and what you will change.", href: "/dashboard/plan", target: "page-tabs" },
  ] },
  { id: "create", title: "Create and publish content", summary: "Write, review, schedule, publish.", href: "/dashboard/studio", goal: { fact: "drafts", label: "Save your first draft" }, steps: [
    { title: "The studio", body: "Pick a tool, describe what you need and edit the result. Suggestions are drafts, never published by themselves.", href: "/dashboard/studio", target: "page-title" },
    { title: "The content library", body: "Every draft keeps its versions and its approval history.", href: "/dashboard/cms/content", target: "page-title" },
    { title: "The calendar", body: "Schedule a post for any time. Drag it to another day to move it.", mobile: "Schedule a post for any time. Open it to change the day or the text.", href: "/dashboard/calendar", target: "page-actions" },
    { title: "Automatic or by hand", body: "With a connected account that supports it, GrowAI publishes for you. Otherwise you get a reminder with the text ready to copy, and mark it as published yourself.", href: "/dashboard/calendar" },
  ] },
  { id: "accounts", title: "Connect social accounts", summary: "What connecting allows, and what it does not.", href: "/dashboard/social", goal: { fact: "accounts", label: "Connect an account" }, note: "Each network must be set up on this server and has to approve the app first.", steps: [
    { title: "Official connections only", body: "You sign in on the network's own page. GrowAI never sees that password.", href: "/dashboard/social", target: "page-title" },
    { title: "What each network allows", body: "Some allow publishing, some only figures. Each card lists what works for that network.", href: "/dashboard/social" },
    { title: "Disconnect at any time", body: "Disconnecting deletes the stored access. Your content and history stay.", href: "/dashboard/social" },
  ] },
  { id: "campaigns", title: "Run a campaign", summary: "Brief, budget, target and results.", href: "/dashboard/crm/campaigns", goal: { fact: "campaigns", label: "Create a campaign" }, steps: [
    { title: "Start with the target", body: "Choose one figure to move and by how much. Open the campaign to see how far along it is, counted from your records.", href: "/dashboard/crm/campaigns", target: "page-title" },
    { title: "Budget", body: "Record what you plan to spend and what you have spent. GrowAI never spends money for you.", href: "/dashboard/crm/campaigns" },
    { title: "Deliverables and tasks", body: "Give each one an owner and a deadline. Move cards across the board as work progresses.", href: "/dashboard/crm/campaigns", target: "page-tabs" },
    { title: "A page for the campaign", body: "Publish a page with a form. People who fill it in become contacts.", href: "/dashboard/cms/campaign-pages", target: "page-title" },
  ] },
  { id: "crm", title: "Look after your contacts", summary: "People, deals, follow-ups and segments.", href: "/dashboard/crm", goal: { fact: "contacts", label: "Add a contact" }, steps: [
    { title: "One set of records", body: "A person appears once, however many areas show them. Change them in one place and it changes everywhere.", href: "/dashboard/crm", target: "page-title" },
    { title: "Contacts and history", body: "Open a contact to log a call or note and see every past interaction.", href: "/dashboard/crm/creator", target: "page-title" },
    { title: "Pipelines", body: "Sales, partnerships and influencer deals each have a board. Drag a deal to its next stage.", mobile: "Sales, partnerships and influencer deals each have a list. Edit a deal to move it to its next stage.", href: "/dashboard/crm/sales", target: "page-tabs" },
    { title: "Segments and export", body: "Save a filter as a segment. Any list can be downloaded as a CSV file.", mobile: "Save a filter as a segment. On the web, any list can be downloaded as a CSV file.", href: "/dashboard/crm/creator", target: "page-tabs" },
  ] },
  { id: "cms", title: "Organise content and media", summary: "Templates, knowledge, files and pages.", href: "/dashboard/cms/content", goal: { fact: "media", label: "Upload a file" }, steps: [
    { title: "Media library", body: "Upload images, video and documents once, tag them and use them in any post.", href: "/dashboard/media", target: "page-title" },
    { title: "Templates", body: "Save structures you reuse and start a draft from one.", href: "/dashboard/cms/templates", target: "page-title" },
    { title: "Knowledge", body: "Documents marked for AI use guide everything it writes. You can also publish a document as a help page.", href: "/dashboard/cms/knowledge", target: "page-title" },
    { title: "Earlier versions", body: "Templates, documents, campaigns and pages keep their earlier versions. Open one to see and restore them.", href: "/dashboard/cms/templates" },
  ] },
  { id: "automation", title: "Automate routine work", summary: "Triggers, steps, waits and webhooks.", href: "/dashboard/automations", goal: { fact: "workflows", label: "Turn on an automation" }, steps: [
    { title: "When this, do that", body: "Choose what starts it, add conditions, then the steps. Ready-made ones are at the bottom.", mobile: "Choose from the ready-made ones here. Building your own is easier on the web, where you can add conditions and steps.", href: "/dashboard/automations", target: "page-actions" },
    { title: "Wait between steps", body: "A wait step pauses the run for days, which makes follow-ups possible.", href: "/dashboard/automations" },
    { title: "Ask before running", body: "Turn this on and each run waits for approval.", href: "/dashboard/automations" },
    { title: "Every run is recorded", body: "Failures are tried again, then listed with the reason and a Retry button.", href: "/dashboard/automations" },
  ] },
  { id: "analytics", title: "Understand your results", summary: "Where numbers come from and how to add them.", href: "/dashboard/analytics", goal: { fact: "metrics", label: "Add or import your first figures" }, steps: [
    { title: "Measured, imported or typed", body: "Figures come from connected accounts, a CSV file or your own entries, and each keeps its source.", href: "/dashboard/analytics", target: "page-title" },
    { title: "Empty means unknown", body: "If nothing was measured, GrowAI shows a dash. It never fills a gap with an estimate.", href: "/dashboard/analytics" },
    { title: "Objectives", body: "Set a target and dates. Progress is counted from your records.", href: "/dashboard/analytics?tab=objectives", target: "page-tabs" },
    { title: "Reports", body: "Create a report for a week, a month or a campaign and share or print it.", href: "/dashboard/reports", target: "page-title" },
  ] },
  { id: "security", title: "Secure your account", summary: "Two-step sign-in, roles and your data.", href: "/dashboard/settings/security", goal: { fact: "mfa", label: "Turn on two-step sign-in" }, steps: [
    { title: "Two-step sign-in", body: "After your password, you type a code from an authenticator app. Keep the recovery codes somewhere safe.", href: "/dashboard/settings/security", target: "page-title" },
    { title: "Give people the smallest role", body: "Viewers look, editors write, clients approve. Only owners and admins manage the workspace.", href: "/dashboard/settings/team", target: "page-tabs" },
    { title: "Your data is yours", body: "Download everything as a file, or delete your account for good.", href: "/dashboard/settings/privacy", target: "page-tabs" },
  ] },
];
export const findTutorial = (id: string) => TUTORIALS.find((t) => t.id === id);
/** Tours for a screen: those that are about it, or that visit it. */
export function toursFor(path: string) {
  const at = path.replace(/\/$/, ""), on = (href?: string) => { const h = href?.split("?")[0]; return h === at || (h && h !== "/dashboard" && at.startsWith(`${h}/`)); };
  return TUTORIALS.filter((t) => on(t.href) || t.steps.some((s) => on(s.href)));
}
