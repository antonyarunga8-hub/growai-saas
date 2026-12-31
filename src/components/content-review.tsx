"use client";
import { useState } from "react";
import Link from "next/link";
import { api, useApi } from "@/lib/client";
import { Async, BusyButton, humanize, relative, Status, useAction } from "./kit";
import { useMe } from "./shell";
import { Textarea } from "./ui/textarea";
import type { Row } from "./record-form";

const STEPS = [
  { action: "submit", label: "Send for review", from: ["draft", "changes_requested"], needs: "write" }, { action: "approve", label: "Approve", from: ["in_review"], needs: "approve" },
  { action: "request_changes", label: "Request changes", from: ["in_review"], needs: "approve" }, { action: "archive", label: "Archive", from: ["draft", "changes_requested", "approved", "published"], needs: "write" }, { action: "reopen", label: "Reopen", from: ["archived"], needs: "write" },
] as const;
export function ContentReview({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { permissions } = useMe();
  const res = useApi<{ record: Row; versions: Row[]; reviews: Row[] }>(`content/${id}`);
  const { busy, run } = useAction();
  const [note, setNote] = useState("");
  const act = async (action: string, extra: object = {}) => { if (await run(action, () => api(`content/${id}`, "POST", { action, ...extra }))) { setNote(""); res.reload(); onChanged(); } };
  return (
    <div className="mt-6 border-t border-zinc-800 pt-5"><Async of={res}>{({ record, versions, reviews }) => { const steps = STEPS.filter((s) => (s.from as readonly string[]).includes(String(record.status)) && permissions[s.needs]); return (
      <>
        <div className="mb-3 flex items-center gap-2"><h3 className="text-sm font-semibold text-zinc-100">Review</h3><Status value={String(record.status)} /></div>
        {record.status === "in_review" && permissions.approve && <Textarea aria-label="Note to the author" placeholder="Note to the author (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="mb-3 min-h-16" />}
        <div className="flex flex-wrap gap-2">{steps.map((s, i) => <BusyButton key={s.action} size="sm" variant={i ? "outline" : "default"} busy={busy === s.action} onClick={() => act(s.action, { ...(note && { note }), ...(s.action === "approve" && { version: record.version }) })}>{s.label}</BusyButton>)}{record.status === "approved" && permissions.write && <Link className="inline-flex h-8 items-center rounded-lg border border-zinc-700 px-3 text-xs text-zinc-200 hover:bg-zinc-800" href={`/dashboard/calendar?content=${id}`}>Schedule it</Link>}</div>
        {reviews.length > 0 && <><h3 className="mb-2 mt-6 text-sm font-semibold text-zinc-100">Approval history</h3><ul className="space-y-1.5 text-sm">{reviews.map((r) => <li key={r.id} className="text-zinc-300">{humanize(String(r.action))}, version {String(r.version)} <span className="text-zinc-500">{relative(String(r.createdAt))}</span>{r.note ? <p className="text-zinc-400">{String(r.note)}</p> : null}</li>)}</ul></>}
        <h3 className="mb-2 mt-6 text-sm font-semibold text-zinc-100">Versions</h3>
        <ul className="space-y-2">{versions.map((v) => <li key={v.id}><details className="rounded-lg border border-zinc-800 px-3 py-2 text-sm"><summary className="cursor-pointer text-zinc-200">Version {String(v.version)} <span className="text-zinc-500">{relative(String(v.createdAt))}</span></summary><p className="mt-2 whitespace-pre-line text-zinc-300">{String(v.body) || "Empty"}</p>{permissions.write && v.version !== record.version && <BusyButton size="sm" variant="outline" className="mt-3" busy={busy === "restore"} onClick={() => act("restore", { version: v.version })}>Restore this version</BusyButton>}</details></li>)}</ul>
      </>); }}</Async></div>
  );
}
