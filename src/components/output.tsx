"use client";
import { useState, type ReactNode } from "react";
import { Textarea } from "./ui/textarea";
import { humanize, num } from "./kit";

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
const label = (k: string) => humanize(k.replace(/([a-z])([A-Z])/g, "$1 $2"));
/** Plain text for the clipboard and the calendar. */
export const toText = (v: Json, depth = 0): string => {
  if (v === null || v === "") return "";
  if (Array.isArray(v)) return v.every((x) => typeof x === "string" && x.startsWith("#")) ? v.join(" ") : v.map((x) => toText(x, depth + 1)).join(v.some((x) => typeof x === "object") ? "\n\n" : "\n");
  if (typeof v === "object") return Object.entries(v).filter(([, x]) => x !== "" && x !== null).map(([k, x]) => (typeof x === "object" ? `${label(k)}\n${toText(x, depth + 1)}` : `${label(k)}: ${x}`)).join("\n");
  return String(v);
};
/** What a tool's result looks like as a ready-to-schedule post, when it has one. */
export function toPost(tool: string, o: { [k: string]: Json }): { content: string; hashtags?: string } | null {
  const s = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : "");
  const tags = Array.isArray(o.hashtags) ? o.hashtags.join(" ") : undefined;
  if (tool === "caption") return { content: [s("hook"), s("caption"), s("callToAction")].filter(Boolean).join("\n\n"), hashtags: tags };
  if (tool === "linkedin") return { content: s("post"), hashtags: tags };
  if (tool === "carousel") return { content: s("caption") };
  if (tool === "rewrite") return { content: s("rewritten") };
  if (tool === "polish") return { content: s("corrected") };
  return null;
}
export function Output({ value, edit }: { value: Json; edit?: (v: Json) => void }) {
  if (value === null || value === "") return edit ? <Editable value="" edit={edit} /> : null;
  if (typeof value === "string") return edit ? <Editable value={value} edit={edit} /> : <p className="whitespace-pre-line text-zinc-200">{value}</p>;
  if (typeof value !== "object") return <p className="text-zinc-200">{typeof value === "number" ? num(value) : String(value)}</p>;
  if (Array.isArray(value)) {
    const replace = edit && ((i: number) => (v: Json) => edit(value.map((x, j) => (j === i ? v : x))));
    if (!edit && value.every((x) => typeof x === "string" && x.startsWith("#"))) return <p className="text-violet-400">{value.join(" ")}</p>;
    return <ol className={value.some((x) => typeof x === "object") ? "space-y-3" : "list-decimal space-y-1.5 pl-5 marker:text-zinc-500"}>{value.map((x, i) => <li key={i} className={typeof x === "object" ? "rounded-lg border border-zinc-800 bg-zinc-950 p-4" : ""}><Output value={x} edit={replace?.(i)} /></li>)}</ol>;
  }
  if (!edit && Array.isArray(value.criteria)) return <Score value={value} />;
  return <dl className="space-y-3">{Object.entries(value).filter(([, v]) => edit || (v !== "" && v !== null && !(Array.isArray(v) && !v.length))).map(([k, v]) => <Pair key={k} name={label(k)}><Output value={v} edit={edit && ((x) => edit({ ...value, [k]: x }))} /></Pair>)}</dl>;
}
const Pair = ({ name, children }: { name: string; children: ReactNode }) => <div><dt className="mb-1 text-xs font-medium text-zinc-500">{name}</dt><dd className="text-sm leading-relaxed">{children}</dd></div>;
function Editable({ value, edit }: { value: string; edit: (v: string) => void }) {
  const [text, setText] = useState(value);
  return <Textarea aria-label="Edit text" value={text} rows={Math.min(12, Math.max(1, Math.ceil(text.length / 70) + text.split("\n").length - 1))} className="min-h-0" onChange={(e) => { setText(e.target.value); edit(e.target.value); }} />;
}
function Score({ value }: { value: { [k: string]: Json } }) {
  const criteria = value.criteria as { name: string; score: number; reason: string; improvement: string }[];
  return <div><p className="flex items-baseline gap-2"><span className="text-4xl font-semibold text-zinc-50">{String(value.overall)}</span><span className="text-sm text-zinc-400">out of 100. {String(value.howItIsCalculated)}</span></p><ul className="mt-5 space-y-4">{criteria.map((c) => <li key={c.name}><div className="flex justify-between text-sm"><span className="font-medium text-zinc-100">{c.name}</span><span className="tabular-nums text-zinc-300">{c.score}/10</span></div><div className="my-1.5 h-2 rounded-full bg-zinc-800"><div className="h-full rounded-full" style={{ width: `${c.score * 10}%`, background: "var(--chart)" }} /></div><p className="text-sm text-zinc-400">{c.reason}</p><p className="mt-1 text-sm text-zinc-200">Try this: {c.improvement}</p></li>)}</ul></div>;
}
