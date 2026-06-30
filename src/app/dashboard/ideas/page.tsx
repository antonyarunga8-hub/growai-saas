"use client";
import { useState } from "react";
import { Lightbulb, RefreshCw, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UpgradeBanner } from "@/components/upgrade-banner";
const PLATFORMS = ["Instagram","TikTok","YouTube","LinkedIn","Twitter/X"];
interface Idea { title: string; description: string; format: string; }
export default function IdeasPage() {
  const [niche, setNiche] = useState("");
  const [platform, setPlatform] = useState("Instagram");
  const [loading, setLoading] = useState(false);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const generate = async () => {
    if (!niche.trim()) { setError("Please enter your niche"); return; }
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche, platform }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setIdeas(data.ideas);
    } catch (e: any) { setError(e.message || "Failed to generate ideas"); } finally { setLoading(false); }
  };
  const copy = (idea: Idea, i: number) => { navigator.clipboard.writeText(`${idea.title}\n${idea.description}`); setCopied(i); setTimeout(() => setCopied(null), 2000); };
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8"><h1 className="text-2xl font-bold text-white flex items-center gap-2"><Lightbulb className="text-amber-400" size={24} />Content Ideas</h1><p className="text-zinc-400 mt-1">Get 10 viral content ideas tailored to your niche.</p></div>
      <UpgradeBanner />
      <Card className="mt-6">
        <CardHeader><CardTitle>Generate ideas</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Your niche</label><Input placeholder="e.g. personal finance, fitness, cooking, tech..." value={niche} onChange={(e) => setNiche(e.target.value)} onKeyDown={(e) => e.key === "Enter" && generate()} /></div>
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Platform</label><Select value={platform} onChange={(e) => setPlatform(e.target.value)}>{PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}</Select></div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <Button onClick={generate} disabled={loading} className="w-full" size="lg">{loading ? <><RefreshCw size={16} className="animate-spin" />Generating ideas...</> : <><Lightbulb size={16} />Get 10 Ideas</>}</Button>
        </CardContent>
      </Card>
      {ideas.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-white">{ideas.length} ideas for {niche}</h2><Button variant="outline" size="sm" onClick={generate}><RefreshCw size={14} />Regenerate</Button></div>
          {ideas.map((idea, i) => (
            <div key={i} className="group bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 rounded-xl p-4 flex items-start justify-between gap-4 transition-colors">
              <div className="flex items-start gap-3">
                <span className="text-zinc-600 font-mono text-sm mt-0.5 w-6 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                <div><p className="text-white font-medium mb-1">{idea.title}</p><p className="text-zinc-400 text-sm">{idea.description}</p><Badge variant="secondary" className="mt-2 text-xs">{idea.format}</Badge></div>
              </div>
              <button onClick={() => copy(idea, i)} className="text-zinc-500 hover:text-zinc-300 transition-colors shrink-0 mt-0.5 opacity-0 group-hover:opacity-100">{copied === i ? <Check size={16} /> : <Copy size={16} />}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
