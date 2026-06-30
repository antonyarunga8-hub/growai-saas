import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sparkles, Lightbulb, Link2, ArrowRight } from "lucide-react";
import Link from "next/link";
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const [captionCount, ideaCount, bio] = await Promise.all([
    prisma.caption.count({ where: { userId } }),
    prisma.idea.count({ where: { userId } }),
    prisma.bioPage.findUnique({ where: { userId } }),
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
          <div><p className="text-sm font-medium text-white">You&apos;re on the Free plan</p><p className="text-xs text-zinc-400 mt-0.5">5 captions and ideas per day. Upgrade for unlimited access.</p></div>
          <Link href="/pricing" className="text-sm bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg transition-colors shrink-0">Upgrade to Pro</Link>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6"><div className="flex items-center gap-3 mb-2"><Sparkles size={18} className="text-violet-400" /><span className="text-sm text-zinc-400">Captions Generated</span></div><p className="text-3xl font-bold text-white">{captionCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6"><div className="flex items-center gap-3 mb-2"><Lightbulb size={18} className="text-amber-400" /><span className="text-sm text-zinc-400">Idea Batches</span></div><p className="text-3xl font-bold text-white">{ideaCount}</p></div>
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6"><div className="flex items-center gap-3 mb-2"><Link2 size={18} className="text-emerald-400" /><span className="text-sm text-zinc-400">Bio Page</span></div><p className="text-sm font-medium text-white mt-1">{bio ? <a href={`/u/${bio.username}`} target="_blank" className="text-emerald-400 hover:underline">growai.app/u/{bio.username}</a> : <span className="text-zinc-500">Not created yet</span>}</p></div>
      </div>
      <h2 className="text-lg font-semibold text-white mb-4">Quick actions</h2>
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { href: "/dashboard/captions", icon: Sparkles, label: "Generate Caption", desc: "Create viral captions for any platform", color: "violet" },
          { href: "/dashboard/ideas", icon: Lightbulb, label: "Get Content Ideas", desc: "10 ideas for your niche instantly", color: "amber" },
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
