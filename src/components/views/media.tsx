"use client";
/* eslint-disable @next/next/no-img-element -- served by our own authenticated route */
import { useState, type FormEvent } from "react";
import { FileText, Film } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { Async, BusyButton, copy, Empty, Field, Modal, num, PageHeader, Pager, Toggle, useAction, useFeedback } from "../kit";
import { Meter } from "../charts";
import { UploadButton, type Asset } from "../media-picker";
import { RelationSelect } from "../record-form";
import { Requires, useMe } from "../shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";

const LICENSES = [["owned", "I made it"], ["licensed", "Licensed"], ["creative_commons", "Creative Commons"], ["client_supplied", "Supplied by a client"], ["unknown", "Not recorded"]];
const mb = (b: number) => `${num(Math.round(b / 104857.6) / 10)} MB`;
export function MediaView() {
  const me = useMe();
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [folder, setFolder] = useState(""), [page, setPage] = useState(1), [open, setOpen] = useState<Asset | null>(null);
  const res = useApi<{ items: Asset[]; total: number; folders: string[]; usedBytes: number; limitBytes: number }>(`media?${new URLSearchParams({ q, kind, folder, page: String(page), limit: "24" })}`);
  return (
    <Requires permission="read">
      <PageHeader title="Media" description="Images, videos and documents, with the rights to use them on record.">{me.permissions.write && <UploadButton folder={folder} onUploaded={res.reload} />}</PageHeader>
      <Async of={res}>{(d) => <>
        <div className="mb-5 flex flex-wrap items-center gap-2"><Input type="search" aria-label="Search media" placeholder="Search names and tags" className="sm:max-w-xs" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /><Select aria-label="Type" className="w-auto" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option><option value="document">Documents</option></Select>{d.folders.length > 0 && <Select aria-label="Folder" className="w-auto" value={folder} onChange={(e) => setFolder(e.target.value)}><option value="">All folders</option>{d.folders.map((f) => <option key={f}>{f}</option>)}</Select>}<div className="ml-auto w-56"><Meter label="Storage" value={d.usedBytes} max={d.limitBytes} text={`${mb(d.usedBytes)} of ${mb(d.limitBytes)}`} /></div></div>
        {d.items.length ? <><ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{d.items.map((a) => <li key={a.id}><button onClick={() => setOpen(a)} className="block w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 text-left hover:border-zinc-600">{a.kind === "image" ? <img src={`/api/v1/media/${a.id}`} alt={a.altText ?? ""} loading="lazy" className="aspect-square w-full object-cover" /> : <span className="grid aspect-square place-items-center text-zinc-500">{a.kind === "video" ? <Film size={36} /> : <FileText size={36} />}</span>}<span className="block truncate px-3 pt-2 text-sm text-zinc-200">{a.name}</span><span className="block px-3 pb-2.5 text-xs text-zinc-500">{mb(a.sizeBytes)}{a.publicKey && ", public link"}{a.kind === "image" && !a.altText && ", no alt text"}</span></button></li>)}</ul><Pager page={page} total={d.total} size={24} onPage={setPage} /></> : <Empty title={q || kind || folder ? "Nothing matches" : "Your library is empty"}>JPEG, PNG, GIF, WebP, MP4 or PDF, up to 25 MB each.</Empty>}
      </>}</Async>
      <Modal side open={Boolean(open)} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <AssetForm key={open.id} asset={open} onChanged={(a) => { setOpen(a); res.reload(); }} />}</Modal>
    </Requires>
  );
}
function AssetForm({ asset: a, onChanged }: { asset: Asset; onChanged: (a: Asset | null) => void }) {
  const me = useMe(); const { busy, run } = useAction(); const { confirm, toast } = useFeedback();
  const [f, setF] = useState({ name: a.name, folder: a.folder ?? "", tags: a.tags.join(", "), altText: a.altText ?? "", license: a.license, licenseNotes: a.licenseNotes ?? "", licenseExpiresAt: a.licenseExpiresAt?.slice(0, 10) ?? "", campaignId: a.campaignId ?? "" });
  const input = (k: keyof typeof f, label: string, help?: string, type = "text") => <Field label={label} help={help}>{(id) => <Input id={id} type={type} disabled={!me.permissions.write} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>;
  const save = async (e: FormEvent) => { e.preventDefault(); const r = await run("save", () => api<Asset>(`media/${a.id}`, "PATCH", { ...f, folder: f.folder || null, altText: f.altText || null, licenseNotes: f.licenseNotes || null, licenseExpiresAt: f.licenseExpiresAt || null, campaignId: f.campaignId || null, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean) }), "Saved"); if (r) onChanged(r); };
  const share = async (on: boolean) => { const r = await run("share", () => api<Asset>(`media/${a.id}`, "PATCH", { public: on })); if (r) onChanged(r); };
  const src = `/api/v1/media/${a.id}`;
  return (
    <div className="space-y-5">
      {a.kind === "image" ? <img src={src} alt={a.altText ?? ""} className="max-h-72 rounded-lg border border-zinc-800" /> : a.kind === "video" ? <video src={src} controls className="max-h-72 w-full rounded-lg" /> : <a href={src} className="text-sm text-violet-400 hover:underline">Download document</a>}
      {me.permissions.write && <><Toggle label="Public link" help="Anyone with the link can see this file. Needed for automatic posts with an image or a video." checked={Boolean(a.publicKey)} disabled={busy === "share"} onChange={share} />{a.publicKey && <Button size="sm" variant="outline" onClick={() => copy(`${window.location.origin}/m/${a.publicKey}${a.kind === "video" ? ".mp4" : ""}`).then(() => toast("Link copied"))}>Copy public link</Button>}</>}
      <form onSubmit={save} className="space-y-4">{input("name", "Name")}{a.kind === "image" && input("altText", "Alt text", "Describe the image for people who cannot see it.")}{input("folder", "Folder")}{input("tags", "Tags", "Separate with commas")}
        <Field label="Usage rights">{(id) => <Select id={id} disabled={!me.permissions.write} value={f.license} onChange={(e) => setF({ ...f, license: e.target.value })}>{LICENSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>}</Field>{f.license !== "owned" && <>{input("licenseNotes", "Licence details", "Source, credit line or agreement")}{input("licenseExpiresAt", "Rights end on", undefined, "date")}</>}
        <Field label="Campaign">{(id) => <RelationSelect id={id} resource="campaigns" label="name" value={f.campaignId} onChange={(campaignId) => setF({ ...f, campaignId })} />}</Field>
        {me.permissions.write && <div className="flex justify-between"><BusyButton type="submit" busy={busy === "save"}>Save</BusyButton><Button type="button" variant="ghost" onClick={async () => { if (await confirm({ title: `Delete ${a.name}?`, body: "Posts that use its public link will lose the image.", action: "Delete" })) if (await run("delete", () => api(`media/${a.id}`, "DELETE"), "Deleted")) onChanged(null); }}>Delete file</Button></div>}
      </form>
    </div>
  );
}
