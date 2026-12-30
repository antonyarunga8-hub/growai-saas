"use client";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/client";
import { fromZonedInput, toZonedInput } from "@/lib/dates";
import { PLATFORMS, type Platform } from "@/lib/platforms";
import { CAPABILITIES, composeText, validatePost } from "@/lib/social/capabilities";
import { BusyButton, Field, Note } from "./kit";
import { RelationSelect } from "./record-form";
import { MediaPicker } from "./media-picker";
import { useMe } from "./shell";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select } from "./ui/select";
import { Textarea } from "./ui/textarea";

export interface Post { id: string; content: string; platform: Platform; scheduledAt: string; status: string; title: string | null; hashtags: string | null; mediaUrl: string | null; linkUrl: string | null; mode: "auto" | "reminder"; recurrence: string | null; recurrenceUntil: string | null; seriesId: string | null; reminderMinutes: number | null; socialAccountId: string | null; campaignId: string | null; contentItemId: string | null; publishedAt: string | null; externalUrl: string | null; lastError: string | null; updatedAt?: string; campaign?: { name: string } | null; socialAccount?: { handle: string; status: string } | null; metric?: Record<string, number | string | null> | null; results?: { id: string; outcome: string; error: string | null; createdAt: string }[] }
const count = (p: Platform, t: string) => [...(p === "X" ? t.replace(/https?:\/\/\S+/g, "x".repeat(23)) : t)].length;

export function PostEditor({ post, initial = {}, onSaved, onCancel }: { post?: Post; initial?: Partial<Post>; onSaved: () => void; onCancel: () => void }) {
  const { workspace } = useMe();
  const tz = workspace.timezone;
  const social = useApi<{ accounts: { id: string; platform: string; handle: string; status: string }[] }>("social");
  const start = post ?? initial;
  const [f, setF] = useState(() => ({
    content: start.content ?? "", platform: (start.platform ?? workspace.platforms[0] ?? "Instagram") as Platform, at: toZonedInput(start.scheduledAt ?? new Date(Date.now() + 3_600_000), tz), title: start.title ?? "", hashtags: start.hashtags ?? "", mediaUrl: start.mediaUrl ?? "", linkUrl: start.linkUrl ?? "",
    account: start.socialAccountId ?? "", recurrence: start.recurrence ?? "", until: start.recurrenceUntil?.slice(0, 10) ?? "", reminder: start.reminderMinutes?.toString() ?? "", campaignId: start.campaignId ?? "",
  }));
  const [busy, setBusy] = useState(""); const [error, setError] = useState("");
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const cap = CAPABILITIES[f.platform];
  const accounts = social.data?.accounts.filter((a) => a.platform === f.platform && a.status !== "revoked") ?? [];
  const mode = f.account ? "auto" : "reminder";
  const draft = { platform: f.platform, content: f.content, hashtags: f.hashtags || null, title: f.title || null, mediaUrl: f.mediaUrl || null, linkUrl: f.linkUrl || null, mode };
  const used = count(f.platform, composeText(draft));
  const problems = f.content ? validatePost(draft) : [];
  const save = async (status: "draft" | "scheduled") => {
    setBusy(status); setError("");
    const body = { ...draft, status, scheduledAt: fromZonedInput(f.at, tz).toISOString(), socialAccountId: f.account || null, ...(!post && { recurrence: f.recurrence || null, recurrenceUntil: f.recurrence && f.until ? new Date(`${f.until}T23:59:59Z`).toISOString() : null }), reminderMinutes: f.reminder ? Number(f.reminder) : null, campaignId: f.campaignId || null, ...(!post && start.contentItemId && { contentItemId: start.contentItemId }) };
    try { await api(post ? `posts/${post.id}` : "posts", post ? "PATCH" : "POST", body); onSaved(); } catch (e) { setError((e as Error).message); setBusy(""); }
  };
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save("scheduled"); }} className="space-y-4">
      {error && <Note tone="error">{error}</Note>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Platform">{(id) => <Select id={id} value={f.platform} onChange={(e) => set({ platform: e.target.value as Platform, account: "" })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</Select>}</Field>
        <Field label="When" help={`${tz.replace(/_/g, " ")} time`}>{(id) => <Input id={id} type="datetime-local" required value={f.at} onChange={(e) => set({ at: e.target.value })} />}</Field>
      </div>
      <Field label="Post" required>{(id) => <><Textarea id={id} required rows={7} value={f.content} onChange={(e) => set({ content: e.target.value })} /><p className={`mt-1.5 text-right text-xs tabular-nums ${used > cap.maxChars ? "text-red-400" : "text-zinc-500"}`}>{used} of {cap.maxChars}</p></>}</Field>
      <Field label="Hashtags">{(id) => <Input id={id} value={f.hashtags} placeholder="#mealprep #nightshift" onChange={(e) => set({ hashtags: e.target.value })} />}</Field>
      <Field label="How it goes out" help={cap.text === "assisted" && cap.image === "assisted" ? cap.requirement : accounts.length ? undefined : `Connect a ${f.platform} account to publish automatically.`}>{(id) => <Select id={id} value={f.account} onChange={(e) => set({ account: e.target.value })}><option value="">Remind me and I will post it</option>{(cap.text === "auto" || cap.image === "auto") && accounts.map((a) => <option key={a.id} value={a.id} disabled={a.status !== "connected"}>Publish as {a.handle}{a.status !== "connected" ? " (reconnect first)" : ""}</option>)}</Select>}</Field>
      <MediaPicker value={f.mediaUrl} onChange={(mediaUrl) => set({ mediaUrl })} />
      <details className="rounded-lg border border-zinc-800 px-4 py-3" open={Boolean(f.recurrence || f.campaignId || f.title || f.linkUrl)}><summary className="cursor-pointer text-sm font-medium text-zinc-200">Link, repeat, reminder and campaign</summary><div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Title" required={cap.requiresTitle}>{(id) => <Input id={id} value={f.title} maxLength={300} onChange={(e) => set({ title: e.target.value })} />}</Field>
        <Field label="Link">{(id) => <Input id={id} type="url" placeholder="https://" value={f.linkUrl} onChange={(e) => set({ linkUrl: e.target.value })} />}</Field>
        {!post && <Field label="Repeat">{(id) => <Select id={id} value={f.recurrence} onChange={(e) => set({ recurrence: e.target.value })}><option value="">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></Select>}</Field>}
        {!post && f.recurrence && <Field label="Until">{(id) => <Input id={id} type="date" value={f.until} onChange={(e) => set({ until: e.target.value })} />}</Field>}
        <Field label="Remind me before">{(id) => <Select id={id} value={f.reminder} onChange={(e) => set({ reminder: e.target.value })}><option value="">No early reminder</option><option value="15">15 minutes</option><option value="60">1 hour</option><option value="1440">1 day</option></Select>}</Field>
        <Field label="Campaign">{(id) => <RelationSelect id={id} resource="campaigns" label="name" value={f.campaignId} onChange={(campaignId) => set({ campaignId })} />}</Field>
      </div></details>
      {problems.map((p) => <Note key={p} tone="warn">{p}</Note>)}
      <div className="flex flex-wrap justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button><BusyButton type="button" variant="outline" busy={busy === "draft"} disabled={!f.content} onClick={() => save("draft")}>Save as draft</BusyButton><BusyButton type="submit" busy={busy === "scheduled"} disabled={problems.length > 0}>{post && post.status !== "draft" ? "Save" : "Schedule"}</BusyButton></div>
    </form>
  );
}
