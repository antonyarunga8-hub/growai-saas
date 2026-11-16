import Link from "next/link";
import { Zap, Sparkles, Lightbulb, Link2, BarChart3, ArrowRight, Check, TrendingUp, Calendar, MessageSquare } from "lucide-react";
export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-950">
      <nav className="border-b border-zinc-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center"><Zap size={16} className="text-white" /></div>
            <span className="font-bold text-lg text-white">GrowAI</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/pricing" className="text-sm text-zinc-400 hover:text-white transition-colors">Pricing</Link>
            <Link href="/login" className="text-sm bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg transition-colors">Get Started</Link>
          </div>
        </div>
      </nav>
      <section className="px-6 py-24 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-violet-600/10 border border-violet-500/20 rounded-full px-4 py-2 text-sm text-violet-300 mb-8"><Sparkles size={14} />Powered by GPT-4o</div>
          <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 leading-tight">Grow faster with{" "}<span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-pink-400">AI content</span></h1>
          <p className="text-xl text-zinc-400 mb-10 max-w-2xl mx-auto">Generate viral captions, discover content ideas, plan your growth strategy, schedule posts, and monetize your audience — all in one AI-powered platform built for creators.</p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link href="/login" className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-lg font-medium transition-colors text-lg">Start for free <ArrowRight size={18} /></Link>
            <Link href="/pricing" className="inline-flex items-center gap-2 border border-zinc-700 hover:border-zinc-500 text-zinc-300 px-6 py-3 rounded-lg font-medium transition-colors text-lg">See pricing</Link>
          </div>
        </div>
      </section>
      <section className="px-6 py-20 border-t border-zinc-800">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-white mb-4">Everything creators need</h2>
          <p className="text-zinc-400 text-center mb-16 text-lg">Stop spending hours on content. Let AI handle the heavy lifting.</p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Sparkles, title: "Caption Generator", desc: "AI-powered captions with hooks and hashtags for any niche and platform.", color: "violet" },
              { icon: Lightbulb, title: "Content Ideas", desc: "10 viral content ideas generated for your niche in seconds.", color: "amber" },
              { icon: TrendingUp, title: "Growth Strategy", desc: "Personalized AI growth plans with milestones, content mix, and weekly schedules.", color: "rose" },
              { icon: Calendar, title: "Content Scheduler", desc: "Plan and schedule your posts across platforms with a visual calendar.", color: "cyan" },
              { icon: MessageSquare, title: "Reply Templates", desc: "AI-generated reply templates for every engagement scenario.", color: "pink" },
              { icon: Link2, title: "Bio Link Page", desc: "Customizable link-in-bio page to monetize your audience traffic.", color: "emerald" },
              { icon: BarChart3, title: "Analytics", desc: "Track caption performance and content generation history.", color: "blue" },
            ].map(({ icon: Icon, title, desc, color }) => (
              <div key={title} className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 hover:border-zinc-700 transition-colors">
                <div className={`w-10 h-10 rounded-lg bg-${color}-600/20 flex items-center justify-center mb-4`}><Icon size={20} className={`text-${color}-400`} /></div>
                <h3 className="font-semibold text-white mb-2">{title}</h3>
                <p className="text-zinc-400 text-sm">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="px-6 py-20 border-t border-zinc-800">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Simple pricing</h2>
          <p className="text-zinc-400 mb-12">Start free. Upgrade when you need more.</p>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: "Free", price: "$0", features: ["5 captions/day","5 ideas/day","2 growth plans/day","5 scheduled posts","3 reply templates/day","1 bio page"] },
              { name: "Pro", price: "$19/mo", features: ["Unlimited captions","Unlimited ideas","Unlimited growth plans","Unlimited scheduling","Unlimited reply templates","Full analytics"], highlight: true },
              { name: "Agency", price: "$49/mo", features: ["Everything in Pro","5 team seats","White-label pages","API access","Priority support"] },
            ].map(({ name, price, features, highlight }) => (
              <div key={name} className={`rounded-xl p-6 border ${highlight ? "border-violet-500 bg-violet-600/10" : "border-zinc-800 bg-zinc-900/50"}`}>
                <h3 className="font-bold text-white text-lg mb-1">{name}</h3>
                <p className="text-2xl font-bold text-white mb-4">{price}</p>
                <ul className="space-y-2 mb-6">{features.map((f) => (<li key={f} className="flex items-center gap-2 text-sm text-zinc-300"><Check size={14} className="text-violet-400" />{f}</li>))}</ul>
                <Link href="/login" className={`block text-center py-2 rounded-lg text-sm font-medium transition-colors ${highlight ? "bg-violet-600 hover:bg-violet-700 text-white" : "border border-zinc-700 hover:border-zinc-500 text-zinc-300"}`}>Get started</Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <footer className="border-t border-zinc-800 px-6 py-8 text-center text-zinc-500 text-sm">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>&copy; 2026 GrowAI. Built by Antony Arunga.</p>
          <div className="flex items-center gap-6 text-xs text-zinc-400">
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
