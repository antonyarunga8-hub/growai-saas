"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { createContext, useCallback, useContext, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Info, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "./ui/button";
import { Card } from "./ui/card";

export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div data-tour="page-title" className="min-w-0 rounded-lg"><h1 className="text-2xl font-semibold text-zinc-50 sm:text-3xl">{title}</h1>{description && <p className="mt-1.5 max-w-2xl text-zinc-400">{description}</p>}</div>
      {children && <div data-tour="page-actions" className="no-print rounded-lg flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
export function Section({ title, description, action, children, className }: { title?: string; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-5", className)}>
      {title && <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-sans text-base font-semibold tracking-normal text-zinc-50">{title}</h2>{description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}</div>{action}</div>}
      {children}
    </Card>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-zinc-700 px-6 py-12 text-center"><p className="font-medium text-zinc-100">{title}</p>{children && <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">{children}</p>}{action && <div className="mt-5 flex justify-center">{action}</div>}</div>;
}
export const Loading = ({ label = "Loading" }: { label?: string }) => <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400"><Loader2 size={16} className="animate-spin" />{label}</div>;

const TONES = { error: ["border-red-500/40 bg-red-500/10 text-red-300", AlertTriangle], warn: ["border-amber-500/40 bg-amber-500/10 text-amber-300", AlertTriangle], info: ["border-zinc-700 bg-zinc-900 text-zinc-300", Info], ok: ["border-emerald-500/40 bg-emerald-500/10 text-emerald-300", Check] } as const;
export function Note({ tone = "info", children, className, action }: { tone?: keyof typeof TONES; children: ReactNode; className?: string; action?: ReactNode }) {
  const [style, Icon] = TONES[tone];
  return <div role={tone === "error" ? "alert" : undefined} className={cn("flex items-start gap-3 rounded-lg border px-4 py-3 text-sm", style, className)}><Icon size={16} className="mt-0.5 shrink-0" /><div className="min-w-0 flex-1">{children}</div>{action}</div>;
}
/** Covers loading and failure for a useApi result. */
export function Async<T>({ of, children, empty }: { of: { data?: T; error?: string; loading: boolean; stale?: boolean; reload: () => void }; children: (data: T) => ReactNode; empty?: ReactNode }) {
  if (of.error && !of.data) return <Note tone="error" action={<Button size="sm" variant="outline" onClick={of.reload}>Try again</Button>}>{of.error}</Note>;
  if (!of.data) return empty ?? <Loading />;
  return <div className={cn("transition-opacity", of.stale && "opacity-60")} aria-busy={of.stale}>{of.error && <Note tone="error" className="mb-4">{of.error}</Note>}{children(of.data)}</div>;
}

export function Field({ label, help, error, required, children, className }: { label: string; help?: string; error?: string; required?: boolean; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return <div className={className}><label htmlFor={id} className="mb-1.5 block text-sm font-medium text-zinc-300">{label}{required && <span className="text-red-400" aria-hidden> *</span>}</label>{children(id)}{help && <p className="mt-1.5 text-xs text-zinc-500">{help}</p>}{error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}</div>;
}
export function Toggle({ label, help, checked, onChange, disabled }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn("flex items-start gap-3", disabled ? "opacity-60" : "cursor-pointer")}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="mt-0.5 flex h-5 w-9 shrink-0 rounded-full bg-zinc-700 p-0.5 transition-colors after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-violet-600 peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet-400" />
      <span className="text-sm"><span className="font-medium text-zinc-200">{label}</span>{help && <span className="mt-0.5 block text-zinc-400">{help}</span>}</span>
    </label>
  );
}

export function Modal({ open, onClose, title, description, children, side, wide }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; side?: boolean; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content aria-describedby={undefined} className={cn("fixed z-50 flex flex-col border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl", side ? "inset-y-0 right-0 w-full max-w-xl border-l" : cn("left-1/2 top-1/2 max-h-[92dvh] w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border", wide ? "max-w-3xl" : "max-w-lg"))}>
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-5 py-4"><div><Dialog.Title className="font-sans text-lg font-semibold text-zinc-50">{title}</Dialog.Title>{description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}</div><Dialog.Close className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-50" aria-label="Close"><X size={18} /></Dialog.Close></div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Tabs({ items, label }: { items: { label: string; href?: string; onClick?: () => void; active: boolean }[]; label: string }) {
  const style = (active: boolean) => cn("whitespace-nowrap border-b-2 px-1 pb-2.5 text-sm font-medium transition-colors", active ? "border-violet-500 text-zinc-50" : "border-transparent text-zinc-400 hover:text-zinc-100");
  return <nav data-tour="page-tabs" aria-label={label} className="no-print mb-6 flex gap-5 overflow-x-auto border-b border-zinc-800">{items.map((t) => t.href ? <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={style(t.active)}>{t.label}</Link> : <button key={t.label} type="button" aria-pressed={t.active} onClick={t.onClick} className={style(t.active)}>{t.label}</button>)}</nav>;
}

const GOOD = ["published", "approved", "won", "active", "paid", "fulfilled", "connected", "succeeded", "done", "delivered", "resolved", "success", "customer", "advocate", "positive", "completed"];
const BAD = ["failed", "lost", "error", "expired", "revoked", "dead", "cancelled", "refunded", "rejected", "suspended", "negative", "overdue"];
const WAIT = ["pending_approval", "needs_manual", "in_review", "changes_requested", "pending", "awaiting_approval", "high", "waiting", "past_due", "paused"];
export const humanize = (s: string) => { const t = s.replace(/_/g, " ").toLowerCase(); return t[0]?.toUpperCase() + t.slice(1); };
const NAMES: Record<string, string> = { needs_manual: "Ready to post", pending_approval: "Awaiting approval" };
export function Status({ value }: { value: string }) {
  const style = GOOD.includes(value) ? "bg-emerald-500/15 text-emerald-300" : BAD.includes(value) ? "bg-red-500/15 text-red-300" : WAIT.includes(value) ? "bg-amber-500/15 text-amber-300" : "bg-zinc-800 text-zinc-300";
  return <span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", style)}>{NAMES[value] ?? humanize(value)}</span>;
}

interface Feedback { toast: (message: string, tone?: "ok" | "error") => void; confirm: (o: { title: string; body: string; action: string }) => Promise<boolean> }
const FeedbackContext = createContext<Feedback>({ toast: () => {}, confirm: async () => false });
export const useFeedback = () => useContext(FeedbackContext);
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: "ok" | "error" }[]>([]);
  const [ask, setAsk] = useState<{ title: string; body: string; action: string } | null>(null);
  const answer = useRef<(v: boolean) => void>(() => {});
  const next = useRef(0);
  const toast = useCallback<Feedback["toast"]>((message, tone = "ok") => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 8000 : 4000);
  }, []);
  const confirm = useCallback<Feedback["confirm"]>((o) => new Promise((resolve) => { answer.current = resolve; setAsk(o); }), []);
  const close = (v: boolean) => { answer.current(v); setAsk(null); };
  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <Modal open={Boolean(ask)} onClose={() => close(false)} title={ask?.title ?? ""}><p className="text-sm text-zinc-300">{ask?.body}</p><div className="mt-6 flex justify-end gap-2"><Button variant="outline" onClick={() => close(false)}>Cancel</Button><Button variant="destructive" onClick={() => close(true)}>{ask?.action}</Button></div></Modal>
      <div aria-live="polite" className="no-print fixed bottom-4 left-4 right-4 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:w-96">
        {toasts.map((t) => <div key={t.id} className="flex w-full items-start gap-3 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 shadow-xl">{t.tone === "ok" ? <Check size={16} className="mt-0.5 text-emerald-400" /> : <AlertTriangle size={16} className="mt-0.5 text-red-400" />}<span className="flex-1">{t.message}</span><button aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-zinc-500 hover:text-zinc-200"><X size={14} /></button></div>)}
      </div>
    </FeedbackContext.Provider>
  );
}
/** Runs an action with a spinner, reports failure, and prevents double submits. */
export function useAction() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async <T,>(key: string, work: () => Promise<T>, done?: string): Promise<T | undefined> => {
    setBusy(key);
    try { const r = await work(); if (done) toast(done); return r; }
    catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(null); }
  }, [toast]);
  return { busy, run };
}
export const BusyButton = ({ busy, children, disabled, ...props }: ButtonProps & { busy?: boolean }) => <Button {...props} disabled={disabled || busy} aria-busy={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{children}</Button>;

export const money = (cents: number, currency = "USD") => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const num = (n: number | null | undefined) => (n == null ? "—" : new Intl.NumberFormat(undefined, { notation: Math.abs(n) >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n));
export const day = (d: string | Date | null | undefined, timeZone?: string) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone }) : "—");
export const when = (d: string | Date, timeZone?: string) => new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone });
export const relative = (d: string | Date) => {
  const s = (new Date(d).getTime() - Date.now()) / 1000, f = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of [["day", 86400], ["hour", 3600], ["minute", 60]] as const) if (Math.abs(s) >= size) return f.format(Math.trunc(s / size), unit);
  return "just now";
};
export function Table({ head, children, label }: { head: (string | null)[]; children: ReactNode; label: string }) {
  return <div className="relative overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900"><table aria-label={label} className="w-full text-left text-sm"><thead><tr className="border-b border-zinc-800 text-xs text-zinc-400">{head.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{h ?? <span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody className="divide-y divide-zinc-800 [&_td]:px-4 [&_td]:py-3">{children}</tbody></table></div>;
}
export function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (p: number) => void }) {
  if (total <= size) return null;
  return <div className="mt-4 flex items-center justify-between text-sm text-zinc-400"><span>{(page - 1) * size + 1}–{Math.min(total, page * size)} of {num(total)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={page * size >= total} onClick={() => onPage(page + 1)}>Next</Button></div></div>;
}
export const copy = (text: string) => navigator.clipboard.writeText(text);
