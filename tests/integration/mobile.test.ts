import { beforeAll, describe, expect, it } from "vitest";
import * as token from "@/app/api/v1/auth/token/route";
import * as register from "@/app/api/v1/auth/register/route";
import * as me from "@/app/api/v1/me/route";
import * as workspace from "@/app/api/v1/workspaces/current/route";
import * as schema from "@/app/api/v1/schema/route";
import * as analytics from "@/app/api/v1/analytics/route";
import * as posts from "@/app/api/v1/posts/route";
import * as post from "@/app/api/v1/posts/[id]/route";
import * as records from "@/app/api/v1/r/[resource]/route";
import * as record from "@/app/api/v1/r/[resource]/[id]/route";
import * as content from "@/app/api/v1/content/[id]/route";
import * as inbox from "@/app/api/v1/inbox/route";
import * as conversation from "@/app/api/v1/inbox/[id]/route";
import * as media from "@/app/api/v1/media/route";
import * as mediaItem from "@/app/api/v1/media/[id]/route";
import * as reports from "@/app/api/v1/reports/route";
import * as report from "@/app/api/v1/reports/[id]/route";
import * as workflows from "@/app/api/v1/workflows/route";
import * as workflow from "@/app/api/v1/workflows/[id]/route";
import * as competitors from "@/app/api/v1/competitors/route";
import * as social from "@/app/api/v1/social/route";
import * as bio from "@/app/api/v1/bio/route";
import * as academy from "@/app/api/v1/academy/route";
import * as support from "@/app/api/v1/support/route";
import * as notifications from "@/app/api/v1/notifications/route";
import * as members from "@/app/api/v1/members/route";
import { prisma } from "@/lib/prisma";
import { call, inHours } from "../helpers";

/**
 * The exact requests growai_app sends, and the fields it casts without a null check. If one of these
 * fails after an API change, the phone app needs the same change.
 */
describe("what the mobile app relies on", () => {
  const email = `mobile-${Date.now()}@example.test`, password = "a-long-test-password";
  let as: { token: string; ws?: string }, refresh: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ok = (r: { status: number; data: any }) => { expect(r.status, JSON.stringify(r.data)).toBeLessThan(300); return r.data; };

  beforeAll(async () => {
    ok(await call(register.POST, "POST", { body: { name: "Mobile User", email, password } }));
    const t = ok(await call(token.POST, "POST", { body: { grant: "password", email, password, device: "GrowAI mobile" } }));
    as = { token: t.accessToken }; refresh = t.refreshToken;
  });

  it("starts from profile and schema", async () => {
    const m = ok(await call(me.GET, "GET", { as }));
    expect(m).toMatchObject({ user: { id: expect.any(String), name: "Mobile User" }, workspace: { id: expect.any(String), name: expect.any(String), currency: expect.any(String), platforms: expect.any(Array), weeklyPosts: expect.any(Number) }, workspaces: [{ id: expect.any(String), role: "OWNER" }], services: { ai: expect.any(Boolean) }, permissions: { read: true, write: true }, plan: "FREE", unread: expect.any(Number), notificationCategories: expect.any(Array) });
    as.ws = m.workspace.id;
    const s = ok(await call(schema.GET, "GET", { as }));
    expect(s).toMatchObject({ resources: { contacts: { label: "Contact", plural: "Contacts", empty: expect.any(String) } }, crm: expect.any(Array), cms: expect.any(Array), tools: expect.any(Array), platforms: expect.any(Array), capabilities: { X: { maxChars: 280, requirement: expect.any(String) } } });
    const first = m.notificationCategories[0].key;
    ok(await call(me.PATCH, "PATCH", { as, body: { notificationPreferences: { [first]: { email: false } } } }));
    ok(await call(workspace.PATCH, "PATCH", { as, body: { name: "Mobile", niche: "", audience: "", goals: "", brandVoice: "", platforms: ["Instagram"], weeklyPosts: 4, requireApproval: false } }));
  });

  it("creates every record type from form defaults and shows it again", async () => {
    const { resources } = ok(await call(schema.GET, "GET", { as }));
    for (const def of Object.values(resources) as { key: string; fields: { name: string; type: string; required?: boolean; readOnly?: boolean; default?: unknown; options?: string[] }[] }[]) {
      const body: Record<string, unknown> = {};
      for (const f of def.fields.filter((f) => !f.readOnly)) {
        // What fieldPayload() in forms.dart produces for an untouched form with the required boxes filled.
        if (f.type === "bool") body[f.name] = f.default ?? false;
        else if (f.type === "tags") body[f.name] = [];
        else if (f.type === "money") body[f.name] = 0;
        else if (f.default != null) body[f.name] = f.type === "number" ? Number(f.default) : String(f.default);
        else if (f.required) body[f.name] = ({ date: f.name === "endsAt" ? "2027-02-01" : "2027-01-01", number: 5, url: "https://example.test", select: f.options?.[0] } as Record<string, unknown>)[f.type] ?? (f.name === "slug" ? "mobile-page" : "Sample");
        else body[f.name] = null;
      }
      // Parts of a plan are always added from inside one.
      if ("quarterId" in body) body.quarterId = ok(await call(records.GET, "GET", { as, params: { resource: "quarters" } })).items[0]?.id ?? ok(await call(records.POST, "POST", { as, params: { resource: "quarters" }, body: { name: "Plan", startsAt: "2027-01-04" } })).id;
      const made = ok(await call(records.POST, "POST", { as, params: { resource: def.key }, body }));
      ok(await call(record.PATCH, "PATCH", { as, params: { resource: def.key, id: made.id }, body }));
      expect(ok(await call(records.GET, "GET", { as, params: { resource: def.key }, query: "?limit=30" })), def.key).toMatchObject({ total: expect.any(Number), items: expect.any(Array) });
      expect(ok(await call(record.GET, "GET", { as, params: { resource: def.key, id: made.id } })).record.id).toBe(made.id);
    }
    const contact = ok(await call(records.POST, "POST", { as, params: { resource: "contacts" }, body: { name: "Noted" } }));
    ok(await call(records.POST, "POST", { as, params: { resource: "activities" }, body: { type: "note", body: "Called", occurredAt: new Date().toISOString(), contactId: contact.id } }));
    expect(ok(await call(record.GET, "GET", { as, params: { resource: "contacts", id: contact.id } })).activities[0]).toMatchObject({ body: "Called", type: "note", occurredAt: expect.any(String) });
    const item = ok(await call(records.POST, "POST", { as, params: { resource: "content" }, body: { title: "Reviewed" } }));
    ok(await call(content.POST, "POST", { as, params: { id: item.id }, body: { action: "submit" } }));
    ok(await call(content.POST, "POST", { as, params: { id: item.id }, body: { action: "approve", version: item.version } }));
  });

  it("schedules, edits and finishes a post", async () => {
    const body = { content: "Hello", platform: "LinkedIn", scheduledAt: inHours(3).toISOString(), status: "scheduled", hashtags: null, title: null, linkUrl: null, mediaUrl: null, campaignId: null, socialAccountId: null, mode: "reminder", reminderMinutes: 15 };
    const p = ok(await call(posts.POST, "POST", { as, body: { ...body, recurrence: "weekly" } }));
    ok(await call(post.PATCH, "PATCH", { as, params: { id: p.id }, body: { ...body, content: "Hello again" } }));
    const list = ok(await call(posts.GET, "GET", { as, query: `?from=${inHours(-24).toISOString()}&to=${inHours(48).toISOString()}&status=` }));
    expect(list.items[0]).toMatchObject({ id: p.id, scheduledAt: expect.any(String), status: "scheduled", platform: "LinkedIn", content: "Hello again" });
    ok(await call(post.POST, "POST", { as, params: { id: p.id }, body: { action: "mark_published" } }));
    ok(await call(post.POST, "POST", { as, params: { id: p.id }, body: { action: "metrics", likes: 3 } }));
    expect(ok(await call(post.GET, "GET", { as, params: { id: p.id } })).metric).toMatchObject({ likes: 3, source: "manual" });
  });

  it("reads growth, reports, automations and competitors", async () => {
    expect(ok(await call(analytics.POST, "POST", { as, body: { source: "manual", rows: [{ platform: "Instagram", date: new Date().toISOString().slice(0, 10), followers: 100 }] } })).saved).toBe(1);
    const a = ok(await call(analytics.GET, "GET", { as, query: "?days=30" }));
    expect(a).toMatchObject({ publishing: { published: expect.any(Number), weeks: expect.any(Array), weeksOnTarget: expect.any(Number), weeklyTarget: 4 }, crm: { newContacts: expect.any(Number) }, revenue: { cents: expect.any(Number) }, funnel: { views: expect.any(Number), leads: expect.any(Number) }, content: { byTime: expect.any(Array), byFormat: expect.any(Array), byPlatform: expect.any(Array), top: expect.any(Array) }, recommendations: expect.any(Array), platforms: [{ platform: "Instagram", sources: ["manual"], series: [{ followers: 100 }] }] });
    const { types } = ok(await call(reports.GET, "GET", { as }));
    for (const type of types.filter((t: string) => t !== "campaign" && t !== "agency")) {
      const made = ok(await call(reports.POST, "POST", { as, body: { type } }));
      expect(ok(await call(report.GET, "GET", { as, params: { id: made.id } })).data).toMatchObject({ currency: expect.any(String), metrics: expect.any(Array), tables: expect.any(Array), recommendations: expect.any(Array) });
    }
    const w = ok(await call(workflows.GET, "GET", { as }));
    const made = ok(await call(workflows.POST, "POST", { as, body: w.recipes[0] }));
    ok(await call(workflow.PATCH, "PATCH", { as, params: { id: made.id }, body: { enabled: false } }));
    expect(w.triggers[made.trigger].label).toEqual(expect.any(String));
    const c = ok(await call(competitors.GET, "GET", { as }));
    ok(await call(competitors.POST, "POST", { as, body: { action: "record", id: c.competitors[0].id, followers: 900 } }));
    expect(ok(await call(competitors.GET, "GET", { as }))).toMatchObject({ gaps: expect.any(Array), autoSync: expect.any(Boolean), competitors: [{ latest: { followers: 900 } }] });
    expect(ok(await call(social.GET, "GET", { as })).platforms[0]).toMatchObject({ platform: expect.any(String), requirement: expect.any(String), configured: expect.any(Boolean) });
  });

  it("answers the inbox", async () => {
    const row = await prisma.conversation.create({ data: { workspaceId: as.ws!, platform: "YouTube", kind: "comment", externalId: "m1", participant: "Otieno", lastMessageAt: new Date(), messages: { create: { direction: "in", author: "Otieno", body: "Nice" } } } });
    expect(ok(await call(inbox.GET, "GET", { as, query: "?status=open&limit=50" })).items[0]).toMatchObject({ participant: "Otieno", lastMessageAt: expect.any(String), messages: [{ body: "Nice" }] });
    const at = { as, params: { id: row.id } };
    ok(await call(conversation.POST, "POST", { ...at, body: { action: "note", text: "Check" } }));
    ok(await call(conversation.POST, "POST", { ...at, body: { action: "create_contact" } }));
    ok(await call(conversation.PATCH, "PATCH", { ...at, body: { status: "closed" } }));
    expect(ok(await call(conversation.GET, "GET", at))).toMatchObject({ canReply: false, status: "closed", contact: { name: "Otieno" } });
  });

  it("uploads media, saves the bio page, learns, asks for help and reads the team", async () => {
    const form = new FormData();
    form.set("file", new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], "photo.png"));
    const file = ok(await call(media.POST, "POST", { as, form }));
    ok(await call(mediaItem.PATCH, "PATCH", { as, params: { id: file.id }, body: { altText: "A dot" } }));
    expect(ok(await call(media.GET, "GET", { as, query: "?limit=60" }))).toMatchObject({ usedBytes: expect.any(Number), limitBytes: expect.any(Number), items: [{ kind: "image", license: expect.any(String), name: "photo.png" }] });
    const page = { username: `m${Date.now()}`, name: "", bio: "", theme: "midnight", published: true, leadCapture: false, showProducts: true, links: [{ title: "Site", url: "https://example.test", emoji: null }] };
    const saved = ok(await call(bio.PUT, "PUT", { as, body: page }));
    ok(await call(bio.PUT, "PUT", { as, body: { ...page, accent: saved.accent, avatar: saved.avatar, leadPrompt: saved.leadPrompt, links: [{ id: saved.links[0].id, title: "Shop", url: "https://example.test", emoji: saved.links[0].emoji }] } }));
    expect(ok(await call(bio.GET, "GET", { as }))).toMatchObject({ page: { links: [{ id: saved.links[0].id, title: "Shop" }] }, clicks: {}, last30Days: {} });
    const lesson = ok(await call(academy.GET, "GET", { as })).courses[0].lessons[0];
    ok(await call(academy.POST, "POST", { as, body: { lessonId: lesson.id, assignment: "Done" } }));
    ok(await call(support.POST, "POST", { as, body: { subject: "Help", message: "Please" } }));
    expect(ok(await call(support.GET, "GET", { as })).items[0]).toMatchObject({ status: "open", messages: [{ body: "Please", fromStaff: false }] });
    expect(ok(await call(notifications.GET, "GET", { as }))).toMatchObject({ unread: expect.any(Number), items: expect.any(Array), announcements: expect.any(Array) });
    ok(await call(notifications.POST, "POST", { as, body: {} }));
    expect(ok(await call(members.GET, "GET", { as })).members[0]).toMatchObject({ userId: expect.any(String), name: expect.any(String), email, role: "OWNER" });
  });

  it("renews and ends the session", async () => {
    const next = ok(await call(token.POST, "POST", { body: { grant: "refresh", refreshToken: refresh } }));
    ok(await call(token.DELETE, "DELETE", { body: { refreshToken: next.refreshToken } }));
    expect((await call(me.GET, "GET", { as: { token: next.accessToken } })).status).toBe(401);
  });
});

describe("sign-up limit", () => {
  const signUp = (ip: string) => call(register.POST, "POST", { headers: { "x-forwarded-for": ip }, body: { name: "Limit", email: `limit-${crypto.randomUUID()}@example.test`, password: "correct-horse-battery", timezone: "UTC" } });
  it("stops one address after ten accounts an hour, without stopping others", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await signUp("203.0.113.9")).status);
    expect(codes.slice(0, 10).every((c) => c < 300)).toBe(true);
    expect(codes[10]).toBe(429);
    // Only the hop our own proxy added counts, so a made-up first address gets nobody a new allowance.
    expect((await signUp("198.51.100.1, 203.0.113.9")).status).toBe(429);
    expect((await signUp("203.0.113.10")).status).toBeLessThan(300);
  });
});
