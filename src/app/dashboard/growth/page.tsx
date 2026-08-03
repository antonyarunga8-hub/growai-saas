"use client";

import { useState } from "react";
import { TrendingUp, Target, Clock, Hash, Zap, Calendar, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { UpgradeBanner } from "@/components/upgrade-banner";

interface GrowthStrategy {
  strategy: {
    milestones: { target: string; timeline: string; actions: string[] }[];
    contentStrategy: {
      postingFrequency: string;
      bestTimes: string[];
      contentMix: { type: string; percentage: number }[];
    };
    hashtagStrategy: {
      primary: string[];
      secondary: string[];
      avoid: string[];
    };
    engagementTips: string[];
    weeklyPlan: { day: string; task: string }[];
  };
}

export default function GrowthPage() {
  const [niche, setNiche] = useState("");
  const [platform, setPlatform] = useState("");
  const [followerCount, setFollowerCount] = useState("");
  const [goal, setGoal] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GrowthStrategy | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!niche || !platform || !followerCount || !goal) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/growth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ niche, platform, followerCount, goal }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate strategy.");
      }

      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <TrendingUp className="h-6 w-6 text-violet-500" />
          AI Growth Strategy Engine
        </h1>
        <p className="text-zinc-400 mt-1">Generate a personalized, data-driven growth plan for your social media.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-lg text-white">Strategy Parameters</CardTitle>
              <CardDescription className="text-zinc-400">Configure your growth goals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Niche / Topic</label>
                <Input
                  placeholder="e.g. Personal Finance, Fitness, Tech..."
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="bg-zinc-800/50 border-zinc-700 text-white placeholder-zinc-500 focus:border-violet-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-4 py-2.5 text-white focus:border-violet-500 focus:outline-none appearance-none"
                >
                  <option value="" disabled>Select platform</option>
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="YouTube">YouTube</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="Twitter/X">Twitter/X</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Current Followers</label>
                <select
                  value={followerCount}
                  onChange={(e) => setFollowerCount(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-4 py-2.5 text-white focus:border-violet-500 focus:outline-none appearance-none"
                >
                  <option value="" disabled>Select range</option>
                  <option value="0-100">0 - 100</option>
                  <option value="100-1K">100 - 1K</option>
                  <option value="1K-10K">1K - 10K</option>
                  <option value="10K-50K">10K - 50K</option>
                  <option value="50K-100K">50K - 100K</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Primary Goal</label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-4 py-2.5 text-white focus:border-violet-500 focus:outline-none appearance-none"
                >
                  <option value="" disabled>Select goal</option>
                  <option value="Grow followers">Grow followers</option>
                  <option value="Increase engagement">Increase engagement</option>
                  <option value="Build authority">Build authority</option>
                  <option value="Monetize audience">Monetize audience</option>
                </select>
              </div>

              {error && <p className="text-red-400 text-sm mt-2">{error}</p>}

              <Button
                onClick={handleGenerate}
                disabled={loading}
                className="w-full bg-violet-600 hover:bg-violet-700 text-white mt-4"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Zap className="mr-2 h-4 w-4" />
                    Generate Strategy
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          <UpgradeBanner />
        </div>

        <div className="md:col-span-2">
          {result ? (
            <div className="space-y-6">
              {/* Milestones */}
              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardHeader>
                  <CardTitle className="text-lg text-white flex items-center gap-2">
                    <Target className="h-5 w-5 text-violet-400" />
                    Growth Milestones
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4">
                    {result.strategy.milestones.map((milestone, idx) => (
                      <div key={idx} className="bg-zinc-800/30 p-4 rounded-lg border border-zinc-800/50">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium text-white">{milestone.target}</h4>
                          <Badge variant="secondary" className="bg-violet-500/10 text-violet-400 border-violet-500/20">
                            {milestone.timeline}
                          </Badge>
                        </div>
                        <ul className="list-disc list-inside text-sm text-zinc-400 space-y-1">
                          {milestone.actions.map((action, aidx) => (
                            <li key={aidx}>{action}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Content Strategy */}
              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardHeader>
                  <CardTitle className="text-lg text-white flex items-center gap-2">
                    <Clock className="h-5 w-5 text-violet-400" />
                    Content Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-zinc-800/30 p-4 rounded-lg border border-zinc-800/50">
                      <p className="text-sm text-zinc-500 mb-1">Posting Frequency</p>
                      <p className="font-medium text-white">{result.strategy.contentStrategy.postingFrequency}</p>
                    </div>
                    <div className="bg-zinc-800/30 p-4 rounded-lg border border-zinc-800/50">
                      <p className="text-sm text-zinc-500 mb-1">Best Times to Post</p>
                      <p className="font-medium text-white">{result.strategy.contentStrategy.bestTimes.join(", ")}</p>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-medium text-zinc-300 mb-3">Content Mix</h4>
                    <div className="space-y-3">
                      {result.strategy.contentStrategy.contentMix.map((mix, idx) => (
                        <div key={idx}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-zinc-300">{mix.type}</span>
                            <span className="text-zinc-400">{mix.percentage}%</span>
                          </div>
                          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-violet-500 rounded-full" 
                              style={{ width: `${mix.percentage}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Hashtags */}
              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardHeader>
                  <CardTitle className="text-lg text-white flex items-center gap-2">
                    <Hash className="h-5 w-5 text-violet-400" />
                    Hashtag Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-zinc-400 mb-2">Primary (High Priority)</p>
                    <div className="flex flex-wrap gap-2">
                      {result.strategy.hashtagStrategy.primary.map((tag, idx) => (
                        <Badge key={idx} className="bg-violet-600/20 text-violet-300 hover:bg-violet-600/30 border-none">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-400 mb-2">Secondary (Niche)</p>
                    <div className="flex flex-wrap gap-2">
                      {result.strategy.hashtagStrategy.secondary.map((tag, idx) => (
                        <Badge key={idx} variant="outline" className="text-zinc-300 border-zinc-700">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-400 mb-2">Avoid (Shadowban Risk)</p>
                    <div className="flex flex-wrap gap-2">
                      {result.strategy.hashtagStrategy.avoid.map((tag, idx) => (
                        <Badge key={idx} variant="destructive" className="bg-red-500/10 text-red-400 hover:bg-red-500/20 border-red-500/20">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Engagement & Plan */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-lg text-white flex items-center gap-2">
                      <Zap className="h-5 w-5 text-violet-400" />
                      Engagement Tips
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {result.strategy.engagementTips.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-zinc-300">
                          <span className="flex-shrink-0 flex items-center justify-center w-5 h-5 rounded-full bg-zinc-800 text-xs font-medium text-violet-400 border border-zinc-700">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-lg text-white flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-violet-400" />
                      Weekly Plan
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {result.strategy.weeklyPlan.map((plan, idx) => (
                        <div key={idx} className="flex gap-3 p-3 bg-zinc-800/30 rounded-lg border border-zinc-800/50">
                          <div className="w-10 font-medium text-sm text-violet-400 flex-shrink-0 pt-0.5">
                            {plan.day.substring(0, 3)}
                          </div>
                          <div className="text-sm text-zinc-300">
                            {plan.task}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <Card className="bg-zinc-900/50 border-zinc-800 h-full min-h-[400px] flex items-center justify-center text-center p-8">
              <div className="max-w-sm space-y-4">
                <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center mx-auto">
                  <TrendingUp className="h-6 w-6 text-violet-500" />
                </div>
                <h3 className="text-lg font-medium text-white">No Strategy Yet</h3>
                <p className="text-zinc-400 text-sm">
                  Fill in your parameters on the left and hit generate to create your personalized AI growth strategy.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
