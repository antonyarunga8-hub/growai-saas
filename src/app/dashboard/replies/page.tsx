"use client";

import { useState } from "react";
import { MessageSquare, Loader2, Copy, Check, Sparkles, AlertCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UpgradeBanner } from "@/components/upgrade-banner";

const SCENARIOS = [
  { id: "new_follower", label: "New Follower", emoji: "👋" },
  { id: "positive_comment", label: "Positive Comment", emoji: "❤️" },
  { id: "question", label: "Question", emoji: "❓" },
  { id: "collaboration", label: "Collaboration Request", emoji: "🤝" },
  { id: "negative_comment", label: "Negative Comment", emoji: "😤" },
  { id: "product_inquiry", label: "Product Inquiry", emoji: "🛒" },
  { id: "thank_you", label: "Thank You", emoji: "🙏" },
  { id: "engagement_bait", label: "Engagement Bait", emoji: "🎯" },
];

const PLATFORMS = ["Instagram", "TikTok", "YouTube", "LinkedIn", "Twitter/X"];

interface Template {
  reply: string;
  tone: string;
  emoji: string;
}

export default function RepliesPage() {
  const [selectedScenario, setSelectedScenario] = useState<string>("");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("Instagram");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Template[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleGenerate = async () => {
    if (!selectedScenario || !selectedPlatform) return;
    
    setIsLoading(true);
    setError(null);
    setResults([]);

    try {
      const scenarioLabel = SCENARIOS.find(s => s.id === selectedScenario)?.label;
      
      const res = await fetch("/api/replies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: scenarioLabel, platform: selectedPlatform }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to generate replies");
      }

      setResults(data.templates || []);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  const copyAllToClipboard = async () => {
    if (results.length === 0) return;
    try {
      const allText = results.map(r => r.reply).join("\n\n");
      await navigator.clipboard.writeText(allText);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  const getToneBadgeColor = (tone: string) => {
    const t = tone.toLowerCase();
    if (t.includes("friendly") || t.includes("casual")) return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
    if (t.includes("professional") || t.includes("authoritative")) return "bg-blue-500/10 text-blue-500 border-blue-500/20";
    if (t.includes("witty") || t.includes("enthusiastic")) return "bg-orange-500/10 text-orange-500 border-orange-500/20";
    return "bg-violet-500/10 text-violet-400 border-violet-500/20";
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-2">
          <MessageSquare className="h-8 w-8 text-violet-500" />
          AI Reply Templates
        </h1>
        <p className="text-zinc-400 mt-2">
          Generate perfectly toned replies for any social media interaction in seconds.
        </p>
      </div>

      <UpgradeBanner />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-xl">Configuration</CardTitle>
              <CardDescription className="text-zinc-400">
                Select the platform and scenario for your replies.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <label className="text-sm font-medium text-zinc-300">Target Platform</label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((platform) => (
                    <button
                      key={platform}
                      onClick={() => setSelectedPlatform(platform)}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                        selectedPlatform === platform
                          ? "bg-violet-600 text-white shadow-lg shadow-violet-900/20"
                          : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                      }`}
                    >
                      {platform}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium text-zinc-300">Scenario</label>
                <div className="grid grid-cols-2 gap-2">
                  {SCENARIOS.map((scenario) => (
                    <button
                      key={scenario.id}
                      onClick={() => setSelectedScenario(scenario.id)}
                      className={`flex items-center gap-2 px-3 py-3 rounded-xl border text-left transition-all ${
                        selectedScenario === scenario.id
                          ? "bg-violet-600/10 border-violet-500 text-violet-100"
                          : "bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800/50"
                      }`}
                    >
                      <span className="text-xl">{scenario.emoji}</span>
                      <span className="text-sm font-medium leading-tight">{scenario.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div className="text-sm text-red-400">{error}</div>
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={isLoading || !selectedScenario}
                className="w-full bg-violet-600 hover:bg-violet-700 text-white py-6 text-lg rounded-xl"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate Templates
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          {!results.length && !isLoading && (
            <Card className="bg-zinc-900/50 border-zinc-800 h-full flex flex-col items-center justify-center min-h-[400px] p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
                <MessageSquare className="w-8 h-8 text-violet-500" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">No Replies Generated Yet</h3>
              <p className="text-zinc-400 max-w-md">
                Select a platform and scenario, then click generate to get 5 customized reply templates tailored for your audience.
              </p>
            </Card>
          )}

          {isLoading && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="bg-zinc-900/50 border-zinc-800 overflow-hidden">
                  <CardContent className="p-6">
                    <div className="animate-pulse space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="h-6 w-24 bg-zinc-800 rounded-full"></div>
                        <div className="h-8 w-8 bg-zinc-800 rounded-lg"></div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-4 w-full bg-zinc-800 rounded"></div>
                        <div className="h-4 w-5/6 bg-zinc-800 rounded"></div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {results.length > 0 && !isLoading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-medium text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-violet-500" />
                  Generated Templates
                </h2>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={copyAllToClipboard}
                  className="border-zinc-700 bg-zinc-800/50 hover:bg-zinc-800 text-zinc-300"
                >
                  {copiedAll ? <Check className="w-4 h-4 mr-2 text-emerald-500" /> : <Copy className="w-4 h-4 mr-2" />}
                  Copy All
                </Button>
              </div>

              {results.map((result, index) => (
                <Card key={index} className="bg-zinc-900/50 border-zinc-800 group transition-all hover:border-violet-500/30">
                  <CardContent className="p-5">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl" role="img" aria-label={result.tone}>{result.emoji}</span>
                          <Badge variant="outline" className={`capitalize font-medium ${getToneBadgeColor(result.tone)} border`}>
                            {result.tone}
                          </Badge>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(result.reply, index)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-400 hover:text-white hover:bg-zinc-800"
                        >
                          {copiedIndex === index ? (
                            <Check className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                      <div className="relative">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-violet-500/20 rounded-full"></div>
                        <p className="pl-4 text-zinc-300 leading-relaxed whitespace-pre-wrap font-medium">
                          {result.reply}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
