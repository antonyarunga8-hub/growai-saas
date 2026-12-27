import { Site } from "@/components/site";
import { PlanCards } from "@/components/plan-cards";
export const metadata = { title: "Pricing", description: "Free, Pro at $19 a month and Agency at $49 a month." };
const QUESTIONS = [
  ["Does every platform post automatically?", "No. It depends on what each platform allows, on your account type and on its review of this app. Where automatic posting is not possible you get a reminder and the finished post. The Social accounts page lists what works for each one."],
  ["Is AI use really unlimited on paid plans?", "There is no daily quota. Limits on how fast requests can be made still apply, to stop abuse."],
  ["What happens to my work if I cancel?", "It stays. Your plan runs to the end of the period you paid for, then the Free limits apply to anything new."],
  ["Will this grow my following?", "Nobody can promise that. GrowAI helps you publish steadily, learn from your own results and answer people faster."],
];
export default function Page() {
  return <Site><div className="mx-auto max-w-6xl px-5 py-14"><h1 className="text-4xl font-semibold text-zinc-50 sm:text-5xl">Pricing</h1><p className="mb-10 mt-3 max-w-xl text-lg text-zinc-400">Prices are in US dollars, billed monthly. Cancel whenever you like.</p><PlanCards /><section className="mt-20 max-w-3xl"><h2 className="text-3xl font-semibold text-zinc-50">Questions</h2><dl className="mt-6 divide-y divide-zinc-800">{QUESTIONS.map(([q, a]) => <div key={q} className="py-5"><dt className="font-medium text-zinc-100">{q}</dt><dd className="mt-2 leading-relaxed text-zinc-400">{a}</dd></div>)}</dl></section></div></Site>;
}
