"use client";
/* eslint-disable @next/next/no-img-element -- user media is served by our own authenticated route, already sized by its owner */
import { useRef, useState, type ChangeEvent } from "react";
import { Film, ImagePlus } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { isVideo } from "@/lib/social/capabilities";
import { Async, BusyButton, Modal, useAction } from "./kit";
import { Button } from "./ui/button";

export interface Asset { id: string; name: string; kind: "image" | "video" | "document"; mimeType: string; sizeBytes: number; folder: string | null; tags: string[]; altText: string | null; license: string; licenseNotes: string | null; licenseExpiresAt: string | null; campaignId: string | null; publicKey: string | null; createdAt: string }
const PART = 4 * 1024 * 1024; // PART_BYTES on the server
async function upload(file: File, folder?: string) {
  const form = new FormData();
  if (folder) form.set("folder", folder);
  if (file.size <= PART) form.set("file", file);
  else {
    if (file.size > 25 * 1024 * 1024) throw new Error("Files can be up to 25 MB");
    const uploadId = crypto.randomUUID(), parts = Math.ceil(file.size / PART);
    for (let n = 0; n < parts; n++) await api(`media/parts?uploadId=${uploadId}&part=${n}`, "POST", file.slice(n * PART, (n + 1) * PART));
    form.set("uploadId", uploadId); form.set("parts", String(parts)); form.set("name", file.name);
  }
  return api<Asset>("media", "POST", form);
}
export function UploadButton({ onUploaded, folder }: { onUploaded: (a: Asset) => void; folder?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, run } = useAction();
  const pick = (e: ChangeEvent<HTMLInputElement>) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void run("up", async () => { for (const file of files) { onUploaded(await upload(file, folder)); } }, files.length > 1 ? `${files.length} files uploaded` : "File uploaded"); };
  return <><input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,application/pdf" onChange={pick} /><BusyButton type="button" busy={busy === "up"} onClick={() => input.current?.click()}><ImagePlus size={16} />Upload</BusyButton></>;
}
/** Platforms fetch the file from a link, so choosing a private file asks to share it first. */
export function MediaPicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const res = useApi<{ items: Asset[] }>(open ? "media?kind=image,video&limit=60" : null);
  const { run } = useAction();
  const choose = (a: Asset) => run("pick", async () => { const publicKey = a.publicKey ?? (await api<Asset>(`media/${a.id}`, "PATCH", { public: true })).publicKey; onChange(`${window.location.origin}/m/${publicKey}${a.kind === "video" ? ".mp4" : ""}`); setOpen(false); });
  return (
    <div><p className="mb-1.5 text-sm font-medium text-zinc-300">Image or video</p>
      {value ? <div className="flex items-center gap-3">{isVideo(value) ? <video src={value} aria-label="Selected video" muted playsInline preload="metadata" className="h-16 w-16 rounded-lg border border-zinc-800 object-cover" /> : <img src={value} alt="Selected" className="h-16 w-16 rounded-lg border border-zinc-800 object-cover" />}<Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>Change</Button><Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Button></div> : <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}><ImagePlus size={14} />Add from media library</Button>}
      <Modal open={open} onClose={() => setOpen(false)} title="Choose an image or a video" description="The file you choose gets a public link so the platform can fetch it." wide>
        <div className="mb-4 flex justify-end"><UploadButton onUploaded={choose} /></div>
        <Async of={res}>{(d) => d.items.length ? <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">{d.items.map((a) => <li key={a.id}><button type="button" onClick={() => choose(a)} className="block w-full overflow-hidden rounded-lg border border-zinc-800 hover:border-violet-500">{a.kind === "video" ? <span className="flex aspect-square w-full flex-col items-center justify-center gap-2 p-2 text-xs text-zinc-300"><Film size={24} aria-hidden /><span className="w-full truncate text-center">{a.name}</span></span> : <img src={`/api/v1/media/${a.id}`} alt={a.altText ?? a.name} loading="lazy" className="aspect-square w-full object-cover" />}</button></li>)}</ul> : <p className="py-8 text-center text-sm text-zinc-400">No images or videos yet. Upload one to use it here.</p>}</Async>
      </Modal>
    </div>
  );
}
