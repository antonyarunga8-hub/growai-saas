import Link from "next/link";
import { PLANS, type PlanId } from "@/lib/plans";

/** Prices and limits come from the same table the API enforces. */
export function PlanCards() {
  return <div className="grid gap-4 md:grid-cols-3">{(Object.entries(PLANS) as [PlanId, (typeof PLANS)[PlanId]][]).map(([id, p]) => (
    <section key={id} className={`flex flex-col rounded-2xl border bg-zinc-900 p-6 ${id === "PRO" ? "border-violet-500" : "border-zinc-800"}`}>
      <h3 className="text-xl font-semibold text-zinc-50">{p.name}</h3><p className="mt-1 text-sm text-zinc-400">{p.description}</p>
      <p className="mt-5 font-display text-4xl font-semibold text-zinc-50">${p.price}{p.price > 0 && <span className="font-sans text-base font-normal text-zinc-400"> a month</span>}</p>
      <ul className="my-6 flex-1 space-y-2.5 text-zinc-300">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
      <Link href={id === "FREE" ? "/register" : `/register?next=${encodeURIComponent("/dashboard/settings/billing")}`} className={`flex h-11 items-center justify-center rounded-lg font-medium ${id === "PRO" ? "bg-violet-600 text-white hover:bg-violet-700" : "border border-zinc-700 text-zinc-100 hover:bg-zinc-800"}`}>{id === "FREE" ? "Start for free" : `Choose ${p.name}`}</Link>
    </section>))}</div>;
}
