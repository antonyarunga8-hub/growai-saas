"use client";
import { useState } from "react";
import { Sparkles, Copy, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UpgradeBanner } from "@/components/upgrade-banner";
const PLATFORMS = ["Instagram","TikTok","Facebook","LinkedIn","Twitter/X"];
const TONES = ["Funny","Inspirational","Bold","Casual","Professional","Storytelling","Educational"];
interface CaptionResult { id: string; hook: string; caption: string; hashtags: string; niche: string; tone: string; platform: string; }
export default function CaptionsPage() {
  const [niche, setNiche] = useState("");
  const [tone, setTone] = useState("Inspirational");
  const [platform, setPlatform] = useState("Instagram");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CaptionResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const generate = async () => {
    if (!niche.trim()) { setError("Please enter your niche"); return; }
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/captions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche, tone, platform }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch (e: any) { setError(e.message || "Failed to generate caption"); } finally { setLoading(false); }
  };
  const copy = (text: string, key: string) => { navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 2000); };
  const fullCaption = result ? `${result.hook}\n\n${result.caption}\n\n${result.hashtags}` : "";
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8"><h1 className="text-2xl font-bold text-white flex items-center gap-2"><Sparkles className="text-violet-400" size={24} />Caption Generator</h1><p className="text-zinc-400 mt-1">Generate viral captions with hooks and hashtags instantly.</p></div>
      <UpgradeBanner />
      <Card className="mt-6">
        <CardHeader><CardTitle>Generate a caption</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Your niche</label><Input placeholder="e.g. fitness, crypto, travel, cooking..." value={niche} onChange={(e) => setNiche(e.target.value)} onKeyDown={(e) => e.key === "Enter" && generate()} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm text-zinc-400 mb-1.5 block">Platform</label><Select value={platform} onChange={(e) => setPlatform(e.target.value)}>{PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}</Select></div>
            <div><label className="text-sm text-zinc-400 mb-1.5 block">Tone</label><Select value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></div>
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <Button onClick={generate} disabled={loading} className="w-full" size="lg">{loading ? <><RefreshCw size={16} className="animate-spin" />Generating...</> : <><Sparkles size={16} />Generate Caption</>}</Button>
        </CardContent>
      </Card>
      {result && (
        <Card className="mt-6">
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle>Your caption</CardTitle><Button variant="outline" size="sm" onClick={() => copy(fullCaption, "all")}>{copied === "all" ? <><Check size={14} />Copied!</> : <><Copy size={14} />Copy all</>}</Button></CardHeader>
          <CardContent className="space-y-4">
            {[{ key: "hook", label: "Hook", value: result.hook }, { key: "cap", label: "Caption", value: result.caption }, { key: "hash", label: "Hashtags", value: result.hashtags }].map(({ key, label, value }) => (
              <div key={key} className="bg-zinc-800/50 rounded-lg p-4 relative group">
                <p className="text-xs text-zinc-500 uppercase tracking-wider mb-2">{label}</p>
                <p className={key === "hash" ? "text-violet-300" : key === "hook" ? "text-white font-medium" : "text-zinc-200 leading-relaxed"}>{value}</p>
                <button onClick={() => copy(value, key)} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-zinc-400 hover:text-white">{copied === key ? <Check size={14} /> : <Copy size={14} />}</button>
              </div>
            ))}
            <Button variant="secondary" className="w-full" onClick={generate}><RefreshCw size={14} />Generate another</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
