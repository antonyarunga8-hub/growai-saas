"use client";
import { useState, useEffect } from "react";
import { Link2, Plus, Trash2, Save, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
interface LinkItem { title: string; url: string; emoji: string; }
export default function BioPage() {
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [links, setLinks] = useState<LinkItem[]>([{ title: "", url: "", emoji: "🔗" }]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setLoading(true);
    fetch("/api/bio").then((r) => r.json()).then((data) => { if (data) { setUsername(data.username || ""); setName(data.name || ""); setBio(data.bio || ""); setLinks(data.links?.length ? data.links : [{ title: "", url: "", emoji: "🔗" }]); } }).finally(() => setLoading(false));
  }, []);
  const addLink = () => setLinks([...links, { title: "", url: "", emoji: "🔗" }]);
  const removeLink = (i: number) => setLinks(links.filter((_, idx) => idx !== i));
  const updateLink = (i: number, field: keyof LinkItem, value: string) => setLinks(links.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)));
  const save = async () => {
    if (!username.trim()) { setError("Username is required"); return; }
    if (!/^[a-z0-9_-]+$/.test(username)) { setError("Username can only contain lowercase letters, numbers, - and _"); return; }
    setError(""); setSaving(true);
    try {
      const res = await fetch("/api/bio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, name, bio, links: links.filter((l) => l.title && l.url) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess(true); setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) { setError(e.message || "Failed to save"); } finally { setSaving(false); }
  };
  if (loading) return <div className="max-w-2xl mx-auto flex items-center justify-center py-20"><RefreshCw size={20} className="animate-spin text-zinc-500" /></div>;
  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8"><h1 className="text-2xl font-bold text-white flex items-center gap-2"><Link2 className="text-emerald-400" size={24} />Bio Page</h1><p className="text-zinc-400 mt-1">Build your link-in-bio page to monetize your audience.</p></div>
      {username && <a href={`/u/${username}`} target="_blank" className="flex items-center gap-2 text-sm text-emerald-400 hover:underline mb-6"><ExternalLink size={14} />View live page: /u/{username}</a>}
      <Card className="mb-6">
        <CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your public bio page details</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Username <span className="text-red-400">*</span></label><div className="flex items-center gap-2"><span className="text-zinc-500 text-sm">growai.app/u/</span><Input placeholder="yourname" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} className="flex-1" /></div></div>
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Display name</label><Input placeholder="Your Name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="text-sm text-zinc-400 mb-1.5 block">Bio</label><Textarea placeholder="Creator | Helping you grow your audience..." value={bio} onChange={(e) => setBio(e.target.value)} rows={3} /></div>
        </CardContent>
      </Card>
      <Card className="mb-6">
        <CardHeader><CardTitle>Links</CardTitle><CardDescription>Add links you want to share with your audience</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {links.map((link, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input placeholder="🔗" value={link.emoji} onChange={(e) => updateLink(i, "emoji", e.target.value)} className="w-14 text-center" />
              <Input placeholder="Link title" value={link.title} onChange={(e) => updateLink(i, "title", e.target.value)} className="flex-1" />
              <Input placeholder="https://..." value={link.url} onChange={(e) => updateLink(i, "url", e.target.value)} className="flex-1" />
              <button onClick={() => removeLink(i)} className="text-zinc-500 hover:text-red-400 transition-colors p-2"><Trash2 size={16} /></button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={addLink} className="mt-2"><Plus size={14} />Add link</Button>
        </CardContent>
      </Card>
      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}
      {success && <p className="text-emerald-400 text-sm mb-4">✓ Bio page saved successfully!</p>}
      <Button onClick={save} disabled={saving} size="lg" className="w-full">{saving ? <><RefreshCw size={16} className="animate-spin" />Saving...</> : <><Save size={16} />Save Bio Page</>}</Button>
    </div>
  );
}
