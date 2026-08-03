"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { UpgradeBanner } from "@/components/upgrade-banner";
import { Calendar, Trash2, CheckCircle2, Loader2 } from "lucide-react";

type ScheduledPost = {
  id: string;
  content: string;
  platform: string;
  scheduledAt: string;
  status: "scheduled" | "posted" | "draft";
  hashtags?: string;
};

export default function SchedulerPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState("");

  const [content, setContent] = useState("");
  const [platform, setPlatform] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [hashtags, setHashtags] = useState("");

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await fetch("/api/scheduler");
      if (!res.ok) throw new Error("Failed to fetch posts");
      const data = await res.json();
      setPosts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content || !platform || !scheduledAt) {
      setError("Please fill in all required fields.");
      return;
    }
    
    setFormLoading(true);
    setError("");

    try {
      const res = await fetch("/api/scheduler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, platform, scheduledAt, hashtags }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to schedule post");
      }

      setContent("");
      setPlatform("");
      setScheduledAt("");
      setHashtags("");
      await fetchPosts();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this scheduled post?")) return;
    
    try {
      const res = await fetch("/api/scheduler", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setPosts(posts.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete", err);
    }
  };

  const handleMarkAsPosted = async (id: string) => {
    try {
      const res = await fetch("/api/scheduler", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "posted" }),
      });
      if (res.ok) {
        setPosts(posts.map((p) => p.id === id ? { ...p, status: "posted" } : p));
      }
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  const groupedPosts = posts.reduce((acc, post) => {
    const date = new Date(post.scheduledAt).toLocaleDateString();
    if (!acc[date]) acc[date] = [];
    acc[date].push(post);
    return acc;
  }, {} as Record<string, ScheduledPost[]>);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "scheduled": return <Badge className="bg-violet-600 text-white hover:bg-violet-700">Scheduled</Badge>;
      case "posted": return <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">Posted</Badge>;
      case "draft": return <Badge className="bg-zinc-600 text-white hover:bg-zinc-700">Draft</Badge>;
      default: return null;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-2">
          <Calendar className="w-8 h-8 text-violet-500" />
          Content Scheduler
        </h1>
        <p className="text-zinc-400">Plan and manage your social media content.</p>
      </div>

      <UpgradeBanner />

      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Schedule New Post</CardTitle>
          <CardDescription className="text-zinc-400">Create a new post and choose when it goes live.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSchedule} className="space-y-4">
            {error && <div className="text-red-400 text-sm p-3 bg-red-400/10 rounded-lg">{error}</div>}
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-300">Content</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your post content here..."
                className="w-full min-h-[120px] bg-zinc-800/50 border border-zinc-700 rounded-lg p-3 text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <option value="Facebook">Facebook</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Schedule Date &amp; Time</label>
                <Input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-300">Hashtags (Optional)</label>
              <Input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                placeholder="#growth #ai #marketing"
                className="w-full bg-zinc-800/50 border border-zinc-700 text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              disabled={formLoading}
              className="w-full md:w-auto bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-medium"
            >
              {formLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Calendar className="w-4 h-4 mr-2" />}
              Schedule Post
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-white">Upcoming Posts</h2>
        
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
          </div>
        ) : Object.keys(groupedPosts).length === 0 ? (
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Calendar className="w-12 h-12 text-zinc-600 mb-4" />
              <p className="text-zinc-400">No posts scheduled yet. Plan your content above.</p>
            </CardContent>
          </Card>
        ) : (
          Object.entries(groupedPosts).map(([date, datePosts]) => (
            <div key={date} className="space-y-4">
              <h3 className="text-lg font-medium text-zinc-300 sticky top-0 py-2 bg-zinc-950/90 backdrop-blur z-10">
                {date}
              </h3>
              <div className="grid gap-4">
                {datePosts.map((post) => (
                  <Card key={post.id} className="bg-zinc-900/50 border-zinc-800">
                    <CardContent className="p-6">
                      <div className="flex flex-col md:flex-row gap-4 justify-between">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline" className="text-zinc-300 border-zinc-700">
                              {post.platform}
                            </Badge>
                            {getStatusBadge(post.status)}
                            <span className="text-xs text-zinc-500">
                              {new Date(post.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-zinc-300 line-clamp-3 break-words whitespace-pre-wrap">
                            {post.content}
                          </p>
                          {post.hashtags && (
                            <p className="text-sm text-violet-400">{post.hashtags}</p>
                          )}
                        </div>
                        
                        <div className="flex flex-row md:flex-col gap-2 justify-end">
                          {post.status === "scheduled" && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => handleMarkAsPosted(post.id)}
                              className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
                            >
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Mark Posted
                            </Button>
                          )}
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => handleDelete(post.id)}
                            className="border-red-900/50 text-red-400 hover:bg-red-900/20 hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
