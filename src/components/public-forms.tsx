"use client";
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

const send = (surface: string, slug: string, body: object) => fetch(`/api/v1/public/${surface}/${encodeURIComponent(slug)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });
export function TrackView({ surface, slug }: { surface: string; slug: string }) {
  useEffect(() => { void send(surface, slug, { type: "view", ...(document.referrer && { referrer: document.referrer.slice(0, 2000) }) }).catch(() => {}); }, [surface, slug]);
  return null;
}
export function TrackedLink({ surface = "bio", slug, id, href, children, ...rest }: { surface?: string; slug: string; id?: string; href: string; children: ReactNode; style?: CSSProperties; className?: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => { if (id) void send(surface, slug, { type: "click", targetId: id }).catch(() => {}); }} {...rest}>{children}</a>;
}
interface Colors { surface: string; border: string; muted: string; text: string }
interface Product { id: string; name: string; description: string | null; price: string; imageUrl: string | null; checkoutUrl: string | null }
export function BioInteractions({ surface, slug, accent, onAccent, colors, products, lead, owner, preview }: { surface: string; slug: string; accent: string; onAccent: string; colors: Colors; products: Product[]; lead: string | null; owner: string; preview?: boolean }) {
  const [ordering, setOrdering] = useState<string | null>(null);
  const box = { background: colors.surface, borderColor: colors.border };
  const button = { background: accent, color: onAccent };
  const form = (extra: object, label: string, thanks: string, message?: string) => <LeadForm {...{ surface, slug, extra, label, thanks, message, owner, colors, button, preview }} />;
  return <>
    {products.length > 0 && <section className="mt-10"><h2 className="mb-3 text-lg font-semibold">Shop</h2><ul className="space-y-3">{products.map((p) => <li key={p.id} className="rounded-xl border p-4" style={box}>
      <div className="flex gap-4">{/* eslint-disable-next-line @next/next/no-img-element -- owner-supplied host */}
        {p.imageUrl && <img src={p.imageUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />}<div className="flex-1"><p className="font-medium">{p.name}</p><p className="text-sm" style={{ color: colors.muted }}>{p.price}</p>{p.description && <p className="mt-1 text-sm" style={{ color: colors.muted }}>{p.description}</p>}</div></div>
      {p.checkoutUrl ? <TrackedLink slug={slug} surface={surface} id={preview ? undefined : p.id} href={p.checkoutUrl} style={button} className="mt-3 block rounded-lg px-4 py-2.5 text-center text-sm font-semibold">Buy</TrackedLink>
        : ordering === p.id ? <div className="mt-4">{form({ type: "order", productId: p.id }, "Send order request", `Thanks. ${owner} will email you about payment.`, "Anything to add? (optional)")}</div> : <button type="button" onClick={() => setOrdering(p.id)} style={button} className="mt-3 w-full rounded-lg px-4 py-2.5 text-sm font-semibold">Request to buy</button>}
    </li>)}</ul></section>}
    {lead && <section className="mt-10 rounded-xl border p-5" style={box}><h2 className="mb-3 text-lg font-semibold">{lead}</h2>{form({ type: "lead" }, "Send", "Thank you. Your details are with " + owner + ".")}</section>}
  </>;
}
export function LeadForm({ surface, slug, extra, label, thanks, message, owner, colors, button, preview }: { surface: string; slug: string; extra: object; label: string; thanks: string; message?: string; owner: string; colors: Colors; button: CSSProperties; preview?: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle"), [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (preview) return;
    const f = new FormData(e.currentTarget); setState("busy"); setError("");
    try {
      const res = await send(surface, slug, { ...extra, name: f.get("name"), email: f.get("email"), message: f.get("message") || undefined, consent: f.get("consent") === "on", website: f.get("website") || undefined });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "That did not send. Please try again.");
      setState("done");
    } catch (x) { setError((x as Error).message); setState("idle"); }
  };
  if (state === "done") return <p role="status">{thanks}</p>;
  const input = "w-full rounded-lg border bg-transparent px-3 py-2.5 text-sm", style = { borderColor: colors.border, color: colors.text };
  return <form onSubmit={submit} className="space-y-3"><input name="name" required maxLength={100} autoComplete="name" aria-label="Your name" placeholder="Your name" className={input} style={style} /><input name="email" type="email" required autoComplete="email" aria-label="Your email" placeholder="Your email" className={input} style={style} />{message && <textarea name="message" maxLength={1000} aria-label={message} placeholder={message} className={input} style={style} />}<input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" /><label className="flex items-start gap-2 text-xs" style={{ color: colors.muted }}><input type="checkbox" name="consent" className="mt-0.5" />{owner} may email me news and offers. I can opt out at any time.</label>{error && <p role="alert" className="text-sm">{error}</p>}<button disabled={state === "busy"} style={button} className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60">{state === "busy" ? "Sending…" : label}</button></form>;
}
