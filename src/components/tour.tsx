"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CircleHelp, X } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { toursFor, type Fact, type Tutorial } from "@/lib/tutorials";
import { Modal } from "./kit";
import { Button } from "./ui/button";

export interface TourData { tutorials: Tutorial[]; progress: { tutorialId: string; step: number; status: "started" | "dismissed" | "completed" }[]; facts: Record<Fact, boolean> }
interface Tours { data?: TourData; error?: string; loading: boolean; reload: () => void; start: (t: Tutorial, step?: number) => void }
const TourContext = createContext<Tours | null>(null);
export const useTours = () => useContext(TourContext)!;

export function TourProvider({ children }: { children: ReactNode }) {
  const router = useRouter(), path = usePathname(), query = useSearchParams();
  const res = useApi<TourData>("tutorials"); const { reload } = res;
  const [at, setAt] = useState<{ tour: Tutorial; step: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const save = useCallback(async (t: Tutorial, step: number, status: string) => { try { await api("tutorials", "POST", { tutorialId: t.id, step, status }, true); setFailed(false); } catch { setFailed(true); } }, []);
  const go = useCallback((tour: Tutorial, step: number) => {
    setAt({ tour, step }); void save(tour, step, "started");
    const { href } = tour.steps[step];
    if (href && href !== `${path}${query.size ? `?${query}` : ""}`) router.push(href);
  }, [path, query, router, save]);
  const end = useCallback(async (status: "dismissed" | "completed") => { if (!at) return; setAt(null); await save(at.tour, at.step, status); reload(); }, [at, reload, save]);
  const step = at && at.tour.steps[at.step];

  // Outlines the part of the screen a step is about, once it has been drawn.
  useEffect(() => {
    if (!step?.target) return;
    let el: HTMLElement | undefined;
    const find = () => { if (el?.isConnected) return; el = [...document.querySelectorAll<HTMLElement>("[data-tour]")].find((e) => e.dataset.tour === step.target && e.getClientRects().length > 0); if (el) { el.setAttribute("data-tour-on", ""); el.scrollIntoView({ block: "nearest" }); } };
    find();
    const timer = setInterval(find, 300);
    return () => { clearInterval(timer); el?.removeAttribute("data-tour-on"); };
  }, [step, path]);

  return <TourContext.Provider value={{ ...res, start: (t, s = 0) => go(t, s) }}>{children}
    {at && step && <section role="dialog" aria-label={`Tour: ${at.tour.title}`} onKeyDown={(e) => { if (e.key === "Escape") void end("dismissed"); }} className="no-print fixed bottom-4 left-4 right-4 z-40 rounded-2xl border border-violet-500/50 bg-zinc-900 p-5 shadow-2xl sm:left-auto sm:w-96">
      <div className="flex items-start justify-between gap-3"><p className="text-xs text-zinc-400">{at.tour.title}, step {at.step + 1} of {at.tour.steps.length}</p><button onClick={() => end("dismissed")} aria-label="Close the tour" className="-m-1.5 rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-50"><X size={16} /></button></div>
      <div aria-live="polite"><h2 className="mt-2 font-sans text-base font-semibold tracking-normal text-zinc-50">{step.title}</h2><p className="mt-1.5 text-sm text-zinc-300">{step.body}</p>
        {at.step === at.tour.steps.length - 1 && at.tour.goal && <p className="mt-3 text-sm text-zinc-400">{res.data?.facts[at.tour.goal.fact] ? "Already done" : "Still to do"}: {at.tour.goal.label.toLowerCase()}.</p>}{at.tour.note && at.step === 0 && <p className="mt-3 text-sm text-amber-300">{at.tour.note}</p>}{failed && <p className="mt-3 text-sm text-red-400">Your place in the tour could not be saved.</p>}</div>
      <div className="mt-4 flex items-center gap-2"><Button size="sm" variant="ghost" onClick={() => end("dismissed")}>Stop here</Button><span className="flex-1" />{at.step > 0 && <Button size="sm" variant="outline" onClick={() => go(at.tour, at.step - 1)}>Back</Button>}{at.step < at.tour.steps.length - 1 ? <Button size="sm" autoFocus onClick={() => go(at.tour, at.step + 1)}>Next</Button> : <Button size="sm" onClick={() => end("completed")}>Finish</Button>}</div>
    </section>}
  </TourContext.Provider>;
}
export function TourList({ tours, onStart }: { tours: Tutorial[]; onStart?: () => void }) {
  const { data, start } = useTours();
  return <ul className="divide-y divide-zinc-800">{tours.map((t) => {
    const p = data?.progress.find((x) => x.tutorialId === t.id), resume = p && p.status !== "completed" && p.step > 0;
    const begin = (step = 0) => { onStart?.(); start(t, step); };
    return <li key={t.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-56"><p className="flex items-center gap-2 font-medium text-zinc-100">{t.title}{p?.status === "completed" && <CheckCircle2 size={15} className="text-emerald-400" aria-label="Completed" />}</p><p className="text-sm text-zinc-400">{t.summary}</p>{t.goal && data && <p className="mt-0.5 text-xs text-zinc-500">{data.facts[t.goal.fact] ? "Done" : "Still to do"}: {t.goal.label.toLowerCase()}</p>}</div>
      {resume && <Button size="sm" onClick={() => begin(p.step)}>Continue from step {p.step + 1}</Button>}<Button size="sm" variant="outline" aria-label={`${p ? "Start again" : "Start"}: ${t.title}`} onClick={() => begin()}>{p ? "Start again" : "Start"}</Button></li>; })}</ul>;
}
/** The question mark in the top bar: tours for the current screen. */
export function HelpButton() {
  const path = usePathname(), [open, setOpen] = useState(false); const { data } = useTours();
  const mine = toursFor(path), tours = mine.length ? mine : data?.tutorials.slice(0, 1) ?? [];
  return <><button data-tour="help" onClick={() => setOpen(true)} aria-label="Help for this screen" title="Help" className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><CircleHelp size={18} /></button>
    <Modal open={open} onClose={() => setOpen(false)} title="Help for this screen"><TourList tours={tours} onStart={() => setOpen(false)} /><p className="mt-5 flex gap-5 text-sm"><Link href="/dashboard/help" onClick={() => setOpen(false)} className="text-violet-400 hover:underline">All tours</Link><Link href="/dashboard/support" onClick={() => setOpen(false)} className="text-violet-400 hover:underline">Ask support</Link></p></Modal></>;
}
