import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sparkles, Lightbulb, Link2, ArrowRight, TrendingUp, Calendar, MessageSquare } from "lucide-react";
import Link from "next/link";
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const [captionCount, ideaCount, bio, growthCount, scheduledCount, replyCount] = await Promise.all([
    prisma.caption.count({ where: { userId } }),
    prisma.idea.count({ where: { userId } }),
    prisma.bioPage.findUnique({ where: { userId } }),
    prisma.growthPlan.count({ where: { userId } }),
    prisma.scheduledPost.count({ where: { userId, status: "scheduled" } }),
    prisma.replyTemplate.count({ where: { userId } }),
  ]);
  const plan = session!.user.plan;
  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Welcome back, {session?.user?.name?.split(" ")[0]} 👋</h1>
        <p className="text-zinc-400 mt-1">Here&apos;s what&apos;s happening with your content.</p>
      </div>
      {plan === "FREE" && (
        <div className="bg-violet-600/10 border border-violet-500/20 rounded-xl p-4 flex items-center justify-between mb-8">
          <div><p className="text-sm font-medium text-white">You&apos;re on the Free plan</p><p className="text-xs text-zinc-400 mt-0.5">Limited daily usage. Upgrade for unlimited access.</p></div>
          <Link href="/pricing" className="text-sm bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg transition-colors shrink-0">Upgrade to Pro</Link>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><Sparkles size={16} className="text-violet-400" /><span className="text-xs text-zinc-400">Captions</span></div><p className="text-2xl font-bold text-white">{captionCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><Lightbulb size={16} className="text-amber-400" /><span className="text-xs text-zinc-400">Ideas</span></div><p className="text-2xl font-bold text-white">{ideaCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><TrendingUp size={16} className="text-rose-400" /><span className="text-xs text-zinc-400">Growth Plans</span></div><p className="text-2xl font-bold text-white">{growthCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><Calendar size={16} className="text-cyan-400" /><span className="text-xs text-zinc-400">Scheduled</span></div><p className="text-2xl font-bold text-white">{scheduledCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><MessageSquare size={16} className="text-pink-400" /><span className="text-xs text-zinc-400">Replies</span></div><p className="text-2xl font-bold text-white">{replyCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><Link2 size={16} className="text-emerald-400" /><span className="text-xs text-zinc-400">Bio Page</span></div><p className="text-sm font-medium text-white mt-1">{bio ? <a href={`/u/${bio.username}`} target="_blank" className="text-emerald-400 hover:underline text-xs">Live ↗</a> : <span className="text-zinc-500 text-xs">Not set</span>}</p></div>
      </div>
      <h2 className="text-lg font-semibold text-white mb-4">Quick actions</h2>
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { href: "/dashboard/captions", icon: Sparkles, label: "Generate Caption", desc: "Create viral captions for any platform", color: "violet" },
          { href: "/dashboard/ideas", icon: Lightbulb, label: "Get Content Ideas", desc: "10 ideas for your niche instantly", color: "amber" },
          { href: "/dashboard/growth", icon: TrendingUp, label: "Growth Strategy", desc: "AI-powered personalized growth plan", color: "rose" },
          { href: "/dashboard/scheduler", icon: Calendar, label: "Schedule Content", desc: "Plan and schedule your posts", color: "cyan" },
          { href: "/dashboard/replies", icon: MessageSquare, label: "Reply Templates", desc: "AI engagement reply templates", color: "pink" },
          { href: "/dashboard/bio", icon: Link2, label: "Edit Bio Page", desc: "Customize your monetization page", color: "emerald" },
        ].map(({ href, icon: Icon, label, desc, color }) => (
          <Link key={href} href={href} className="group bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 rounded-xl p-6 transition-colors">
            <div className={`w-10 h-10 rounded-lg bg-${color}-600/20 flex items-center justify-center mb-4`}><Icon size={20} className={`text-${color}-400`} /></div>
            <h3 className="font-semibold text-white mb-1 group-hover:text-violet-300 transition-colors flex items-center gap-2">{label}<ArrowRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" /></h3>
            <p className="text-zinc-400 text-sm">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
