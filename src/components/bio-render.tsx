/* eslint-disable @next/next/no-img-element -- owner-supplied images from any host */
import { LogoMark } from "./logo";
import type { ReactNode } from "react";
import Link from "next/link";
import { BIO_THEMES, onAccent } from "@/lib/bio-themes";
import { BioInteractions, TrackedLink } from "./public-forms";

export interface BioData { username: string; name: string | null; bio: string | null; avatar: string | null; theme: string; accent: string; leadCapture: boolean; leadPrompt: string | null; links: { id?: string; title: string; url: string; emoji?: string | null }[]; products: { id: string; name: string; description: string | null; price: string; imageUrl: string | null; checkoutUrl: string | null }[]; branded: boolean }
/** Used by the public page and the editor's preview, so they cannot differ. */
export function BioRender({ data: d, preview }: { data: BioData; preview?: boolean }) {
  const t = BIO_THEMES[d.theme] ?? BIO_THEMES.midnight;
  const surface = { background: t.surface, borderColor: t.border };
  const Shell = ({ children }: { children: ReactNode }) => <div style={{ background: t.background, color: t.text }} className={preview ? "rounded-xl px-5 py-10" : "min-h-dvh px-5 py-14"}><div className="mx-auto w-full max-w-md">{children}</div></div>;
  const name = d.name || d.username;
  return Shell({ children: <>
    <header className="mb-8 text-center">{d.avatar ? <img src={d.avatar} alt="" className="mx-auto mb-4 h-24 w-24 rounded-full object-cover" /> : <div className="mx-auto mb-4 grid h-24 w-24 place-items-center rounded-full font-display text-4xl font-semibold" style={{ background: d.accent, color: onAccent(d.accent) }}>{(name || "?")[0]?.toUpperCase()}</div>}<h1 className="text-2xl font-semibold">{name}</h1>{d.bio && <p className="mt-2 whitespace-pre-line leading-relaxed" style={{ color: t.muted }}>{d.bio}</p>}</header>
    <ul className="space-y-3">{d.links.filter((l) => l.title && l.url).map((l, i) => <li key={l.id ?? i}><TrackedLink slug={d.username} id={preview ? undefined : l.id} href={l.url} style={surface} className="flex items-center gap-3 rounded-xl border px-5 py-4 font-medium transition-transform hover:-translate-y-0.5">{l.emoji && <span aria-hidden>{l.emoji}</span>}<span className="flex-1">{l.title}</span></TrackedLink></li>)}</ul>
    <BioInteractions preview={preview} surface="bio" slug={d.username} accent={d.accent} onAccent={onAccent(d.accent)} colors={{ surface: t.surface, border: t.border, muted: t.muted, text: t.text }} products={d.products} lead={d.leadCapture ? d.leadPrompt || "Get updates by email" : null} owner={name} />
    {d.branded && <p className="mt-12 text-center text-xs" style={{ color: t.muted }}><Link href="/" className="inline-flex items-center gap-1.5 hover:underline"><LogoMark plain className="h-4 w-4" />Made with GrowAI</Link></p>}
  </> });
}
