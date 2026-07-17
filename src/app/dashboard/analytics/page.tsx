import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BarChart3, Sparkles, Lightbulb, Calendar } from "lucide-react";
export default async function AnalyticsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const [captions, ideas] = await Promise.all([
    prisma.caption.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.idea.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8"><h1 className="text-2xl font-bold text-white flex items-center gap-2"><BarChart3 className="text-blue-400" size={24} />Analytics</h1><p className="text-zinc-400 mt-1">Your content generation history.</p></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {[
          { label: "Total Captions", value: captions.length, icon: Sparkles, color: "violet" },
          { label: "Total Idea Batches", value: ideas.length, icon: Lightbulb, color: "amber" },
          { label: "Platforms Used", value: Array.from(new Set(captions.map(c => c.platform))).length, icon: BarChart3, color: "blue" },
          { label: "Niches Explored", value: Array.from(new Set(captions.map(c => c.niche))).length, icon: Calendar, color: "emerald" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
            <div className={`w-8 h-8 rounded-lg bg-${color}-600/20 flex items-center justify-center mb-3`}><Icon size={16} className={`text-${color}-400`} /></div>
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-zinc-400 mt-1">{label}</p>
          </div>
        ))}
      </div>
      <h2 className="text-lg font-semibold text-white mb-4">Recent captions</h2>
      <div className="space-y-3">
        {captions.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">No captions yet. <a href="/dashboard/captions" className="text-violet-400 hover:underline">Generate your first one →</a></div>
        ) : captions.map((c) => (
          <div key={c.id} className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0"><p className="text-white font-medium truncate">{c.hook}</p><p className="text-zinc-400 text-sm mt-1 line-clamp-2">{c.caption}</p></div>
              <div className="text-right shrink-0"><span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-1 rounded-md">{c.platform}</span><p className="text-xs text-zinc-500 mt-1">{c.niche}</p></div>
            </div>
            <p className="text-xs text-zinc-600 mt-2">{new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
