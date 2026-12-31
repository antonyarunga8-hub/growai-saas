"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Copy, FilePlus2, Pencil, RefreshCw, Star, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { copy, relative, Section, useAction, useFeedback } from "./kit";
import { useMe } from "./shell";
import { Button } from "./ui/button";
import { Output, toPost, toText, type Json } from "./output";

export interface Generation { id: string; tool: string; platform: string | null; title: string; input: Record<string, string>; output: { [k: string]: Json }; favorite: boolean; createdAt: string; editedAt: string | null }
export const DRAFT_KEY = "growai-draft";
export function GenerationCard({ item, onChange, onDelete, onRegenerate, busy: outer }: { item: Generation; onChange: (g: Generation) => void; onDelete: () => void; onRegenerate?: () => void; busy?: boolean }) {
  const router = useRouter();
  const { permissions } = useMe();
  const { toast, confirm } = useFeedback();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<{ [k: string]: Json } | null>(null);
  const post = toPost(item.tool, item.output);
  const save = (patch: object, next: Partial<Generation>, done?: string) => run("save", async () => { await api(`generations/${item.id}`, "PATCH", patch); onChange({ ...item, ...next }); }, done);
  const schedule = () => { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...post, platform: item.platform })); router.push("/dashboard/calendar?new=1"); };
  const toContent = () => run("content", async () => { const r = await api("r/content", "POST", { title: item.title, body: post?.content ?? toText(item.output), platform: item.platform || null, format: item.tool }); router.push(`/dashboard/cms/content?id=${r.id}`); });
  const remove = async () => { if (await confirm({ title: "Delete this result?", body: "It will be removed from your history for everyone in this workspace.", action: "Delete" })) await run("delete", async () => { await api(`generations/${item.id}`, "DELETE"); onDelete(); }); };
  return (
    <Section title={item.title} description={`${relative(item.createdAt)}${item.editedAt ? ", edited" : ""}`} action={permissions.write && <button aria-label={item.favorite ? "Remove from favourites" : "Add to favourites"} aria-pressed={item.favorite} onClick={() => save({ favorite: !item.favorite }, { favorite: !item.favorite })} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800"><Star size={18} className={cn(item.favorite && "fill-amber-400 text-amber-400")} /></button>}>
      <Output key={draft ? "edit" : item.editedAt} value={draft ?? item.output} edit={draft ? (v) => setDraft(v as { [k: string]: Json }) : undefined} />
      <div className="mt-5 flex flex-wrap gap-2 border-t border-zinc-800 pt-4">
        {draft ? <><Button size="sm" disabled={busy === "save"} onClick={async () => { await save({ output: draft }, { output: draft, editedAt: new Date().toISOString() }, "Changes saved"); setDraft(null); }}>Save changes</Button><Button size="sm" variant="outline" onClick={() => setDraft(null)}>Discard</Button></> : <>
          <Button size="sm" variant="secondary" onClick={() => copy(post ? [post.content, post.hashtags].filter(Boolean).join("\n\n") : toText(item.output)).then(() => toast("Copied"))}><Copy size={14} />Copy</Button>
          {permissions.write && <>{post && <Button size="sm" variant="secondary" onClick={schedule}><CalendarPlus size={14} />Schedule</Button>}<Button size="sm" variant="secondary" disabled={busy === "content"} onClick={toContent}><FilePlus2 size={14} />Save as content</Button><Button size="sm" variant="ghost" onClick={() => setDraft(item.output)}><Pencil size={14} />Edit</Button>{onRegenerate && <Button size="sm" variant="ghost" disabled={outer} onClick={onRegenerate}><RefreshCw size={14} className={outer ? "animate-spin" : ""} />Regenerate</Button>}<Button size="sm" variant="ghost" onClick={remove}><Trash2 size={14} />Delete</Button></>}
        </>}
      </div>
    </Section>
  );
}
