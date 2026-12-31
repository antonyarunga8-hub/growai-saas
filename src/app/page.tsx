import Link from "next/link";
import { Site } from "@/components/site";
import { PlanCards } from "@/components/plan-cards";

const WORK = [
  ["Plan", "Set a pace you can keep. See the day, week or month, drag posts to move them, and send work for approval before it goes out."],
  ["Create", "Captions, hooks, scripts, threads and carousels written in your brand voice, plus a score that tells you what to fix and how it was worked out."],
  ["Publish", "Connect accounts through each platform's own sign-in. Where a platform does not allow automatic posting, you get a reminder and the finished post."],
  ["Learn", "Best times and formats come from your own results. When there is not enough data, GrowAI says so instead of guessing."],
  ["Follow up", "Comments, leads, brand deals and clients share one history, so a reply today knows what was said last month."],
  ["Earn", "A bio page with products and lead forms shows which visits became clicks, contacts and orders."],
];
const EXAMPLE = [
  ["Post twice more this week", "You planned 4 and published 2."],
  ["Move your next post to Tuesday evening", "Your last 6 Tuesday evening posts averaged 41 engagements. The rest averaged 18."],
  ["Reply to 3 people who asked about pricing", "They wrote more than a day ago."],
];
const LIMITS = ["No bought followers, engagement pods or automated comments", "No promises that a post will go viral", "No password sharing. Connections use official sign-in and can be revoked", "No invented numbers. Missing data is shown as missing"];
const primary = "inline-flex h-12 items-center rounded-lg bg-violet-600 px-6 font-medium text-white hover:bg-violet-700";

export default function LandingPage() {
  return (
    <Site>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div><h1 className="text-5xl font-bold leading-[1.05] text-zinc-50 sm:text-6xl">Know what to post next, and why.</h1><p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-300">GrowAI plans, writes, schedules and measures your social media in one place, then tells you the next useful thing to do from your own results.</p><div className="mt-8 flex flex-wrap items-center gap-5"><Link href="/register" className={primary}>Start for free</Link><Link href="/pricing" className="font-medium text-zinc-200 underline-offset-4 hover:underline">See plans</Link></div></div>
        <figure className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8"><h2 className="text-xl font-semibold text-zinc-50">What to do next</h2><ol className="mt-5 divide-y divide-zinc-800">{EXAMPLE.map(([t, b]) => <li key={t} className="py-4 first:pt-0"><p className="font-medium text-zinc-100">{t}</p><p className="mt-1 text-sm text-zinc-400">{b}</p></li>)}</ol><figcaption className="border-t border-zinc-800 pt-4 text-xs text-zinc-500">An example. Yours is calculated from your own activity.</figcaption></figure>
      </section>
      <section className="border-y border-zinc-800 bg-zinc-900"><div className="mx-auto max-w-6xl px-5 py-16 lg:py-20"><h2 className="max-w-xl text-3xl font-semibold text-zinc-50 sm:text-4xl">The whole week of a creator, without six tabs</h2><dl className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{WORK.map(([t, b]) => <div key={t}><dt className="font-display text-xl font-semibold text-zinc-50">{t}</dt><dd className="mt-2 leading-relaxed text-zinc-400">{b}</dd></div>)}</dl></div></section>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2 lg:py-20"><h2 className="text-3xl font-semibold text-zinc-50 sm:text-4xl">What we will not do</h2><ul className="divide-y divide-zinc-800 text-lg text-zinc-300">{LIMITS.map((l) => <li key={l} className="py-4 first:pt-0">{l}</li>)}</ul></section>
      <section className="border-t border-zinc-800"><div className="mx-auto max-w-6xl px-5 py-16 lg:py-20"><h2 className="mb-8 text-3xl font-semibold text-zinc-50 sm:text-4xl">Start free, pay when it helps</h2><PlanCards /></div></section>
    </Site>
  );
}
