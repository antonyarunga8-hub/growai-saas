import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Zap } from "lucide-react";
import Link from "next/link";
export async function generateMetadata({ params }: { params: { username: string } }) {
  const bio = await prisma.bioPage.findUnique({ where: { username: params.username } });
  if (!bio) return { title: "Not found" };
  return { title: `${bio.name || bio.username} | GrowAI`, description: bio.bio || `Check out ${bio.username}'s links` };
}
export default async function PublicBioPage({ params }: { params: { username: string } }) {
  const bio = await prisma.bioPage.findUnique({ where: { username: params.username }, include: { links: { orderBy: { order: "asc" } } } });
  if (!bio) notFound();
  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-start pt-16 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">{(bio.name || bio.username)[0].toUpperCase()}</div>
          <h1 className="text-xl font-bold text-white">{bio.name || bio.username}</h1>
          {bio.bio && <p className="text-zinc-400 text-sm mt-2 leading-relaxed">{bio.bio}</p>}
        </div>
        <div className="space-y-3">
          {bio.links.map((link) => (
            <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-xl px-5 py-4 transition-all group">
              {link.emoji && <span className="text-xl">{link.emoji}</span>}
              <span className="flex-1 text-white font-medium text-sm">{link.title}</span>
              <span className="text-zinc-500 group-hover:text-zinc-300 transition-colors">↗</span>
            </a>
          ))}
        </div>
        <div className="text-center mt-10"><Link href="/" className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-400 transition-colors"><Zap size={12} />Powered by GrowAI</Link></div>
      </div>
    </div>
  );
}
