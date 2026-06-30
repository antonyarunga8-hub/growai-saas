"use client";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Check, Zap } from "lucide-react";
import Link from "next/link";
const plans = [
  { id: "FREE", name: "Free", price: 0, description: "Perfect to get started", features: ["5 AI captions per day","5 content ideas per day","1 bio page","Basic analytics"] },
  { id: "PRO", name: "Pro", price: 19, description: "For serious creators", highlight: true, features: ["Unlimited AI captions","Unlimited content ideas","Bio page + customization","Full analytics dashboard","Priority support"] },
  { id: "AGENCY", name: "Agency", price: 49, description: "For teams and agencies", features: ["Everything in Pro","5 team seats","White-label bio pages","API access","Custom domain support"] },
];
export default function PricingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const handleCheckout = async (planId: string) => {
    if (!session) { router.push("/login"); return; }
    if (planId === "FREE") return;
    setLoading(planId);
    const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: planId }) });
    const { url } = await res.json();
    if (url) window.location.href = url;
    setLoading(null);
  };
  return (
    <div className="min-h-screen bg-zinc-950">
      <nav className="border-b border-zinc-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2"><div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center"><Zap size={16} className="text-white" /></div><span className="font-bold text-lg text-white">GrowAI</span></Link>
          {session ? <Link href="/dashboard" className="text-sm text-violet-400 hover:underline">Dashboard →</Link> : <Link href="/login" className="text-sm bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg">Sign in</Link>}
        </div>
      </nav>
      <div className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-16"><h1 className="text-4xl font-bold text-white mb-4">Simple, transparent pricing</h1><p className="text-zinc-400 text-lg">Start free. Scale as you grow.</p></div>
        <div className="grid md:grid-cols-3 gap-8">
          {plans.map((plan) => (
            <div key={plan.id} className={`rounded-2xl p-8 border ${plan.highlight ? "border-violet-500 bg-violet-600/10 relative" : "border-zinc-800 bg-zinc-900/50"}`}>
              {plan.highlight && <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-violet-600 text-white text-xs font-bold px-3 py-1 rounded-full">MOST POPULAR</div>}
              <h3 className="font-bold text-xl text-white mb-1">{plan.name}</h3>
              <p className="text-zinc-400 text-sm mb-4">{plan.description}</p>
              <div className="mb-6"><span className="text-4xl font-bold text-white">${plan.price}</span>{plan.price > 0 && <span className="text-zinc-400">/month</span>}</div>
              <ul className="space-y-3 mb-8">{plan.features.map((f) => (<li key={f} className="flex items-start gap-2 text-sm text-zinc-300"><Check size={16} className="text-violet-400 mt-0.5 shrink-0" />{f}</li>))}</ul>
              <button onClick={() => handleCheckout(plan.id)} disabled={!!loading || session?.user?.plan === plan.id} className={`w-full py-3 rounded-lg font-medium text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${plan.highlight ? "bg-violet-600 hover:bg-violet-700 text-white" : "border border-zinc-700 hover:border-zinc-500 text-zinc-300"}`}>
                {loading === plan.id ? "Redirecting..." : session?.user?.plan === plan.id ? "Current Plan" : plan.price === 0 ? "Get Started" : `Upgrade to ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
