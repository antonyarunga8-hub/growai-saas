import type { ReactNode } from "react";
import Link from "next/link";
import { Logo, LogoMark } from "./logo";

const cta = "inline-flex h-10 items-center rounded-lg bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700";
export function SiteHeader() {
  return <header className="border-b border-zinc-800"><nav aria-label="Site" className="mx-auto flex max-w-6xl items-center gap-5 px-5 py-4"><Link href="/" className="rounded-md"><Logo /></Link><div className="flex-1" /><Link href="/pricing" className="text-sm text-zinc-300 hover:underline">Pricing</Link><Link href="/login" className="text-sm text-zinc-300 hover:underline">Sign in</Link><Link href="/register" className={`${cta} hidden sm:inline-flex`}>Create account</Link></nav></header>;
}
export function SiteFooter() {
  return <footer className="border-t border-zinc-800"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-zinc-400"><p className="flex items-center gap-3"><LogoMark className="h-6 w-6" /><span>&copy; {new Date().getFullYear()} GrowAI. Built by Antony Arunga.</span></p><ul className="flex flex-wrap gap-5">{[["/pricing", "Pricing"], ["/terms", "Terms"], ["/privacy", "Privacy"], ["/cookies", "Cookies"]].map(([h, l]) => <li key={h}><Link href={h} className="hover:underline">{l}</Link></li>)}</ul></div></footer>;
}
export const Site = ({ children }: { children: ReactNode }) => <div className="flex min-h-dvh flex-col"><SiteHeader /><main className="flex-1">{children}</main><SiteFooter /></div>;
export const AuthShell = ({ children, wide }: { children: ReactNode; wide?: boolean }) => <div className="flex min-h-dvh flex-col px-5 py-8"><Link href="/" className="rounded-md"><Logo /></Link><main className={`mx-auto my-auto w-full py-10 ${wide ? "max-w-xl" : "max-w-sm"}`}>{children}</main></div>;
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <Site><article className="prose-doc mx-auto max-w-2xl px-5 py-14"><h1 className="text-4xl font-semibold text-zinc-50">{title}</h1><p className="mt-2 text-sm text-zinc-500">Last updated {updated}</p>{children}</article></Site>;
}
/** Shows an address only once the operator has set one that they really receive mail at. */
export function ContactUs() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return email ? <p>Write to <a href={`mailto:${email}`}>{email}</a>.</p> : <p>Sign in and send us a message from <Link href="/dashboard/support">Help</Link>.</p>;
}
