"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { BusyButton, Field, FeedbackProvider, useAction } from "../kit";
import { PlatformPicker, ZoneSelect } from "./settings";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

interface Props { workspace: { niche: string | null; audience: string | null; goals: string | null; brandVoice: string | null; platforms: string[]; weeklyPosts: number; timezone: string } }
export const Onboarding = (p: Props) => <FeedbackProvider><Steps {...p} /></FeedbackProvider>;
function Steps({ workspace }: Props) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ niche: workspace.niche ?? "", audience: workspace.audience ?? "", goals: workspace.goals ?? "", brandVoice: workspace.brandVoice ?? "", platforms: workspace.platforms, weeklyPosts: workspace.weeklyPosts, timezone: workspace.timezone });
  const { busy, run } = useAction();
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }));
  const finish = (save: boolean) => run("go", async () => { if (save) await api("workspaces/current", "PATCH", { ...f, niche: f.niche || null, audience: f.audience || null, goals: f.goals || null, brandVoice: f.brandVoice || null }); await api("me", "PATCH", { onboarded: true }); window.location.assign("/dashboard"); });
  const titles = ["What do you make, and for whom?", "Where and how often do you publish?", "How do you sound?"];
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (step < 2) setStep(step + 1); else void finish(true); }} className="space-y-6">
      <div><p className="text-sm text-zinc-400">Step {step + 1} of 3</p><h1 className="mt-1 text-3xl font-semibold text-zinc-50">{titles[step]}</h1></div>
      {step === 0 && <><Field label="Your niche" required>{(id) => <Input id={id} required autoFocus maxLength={200} placeholder="Meal prep for night-shift nurses" value={f.niche} onChange={(e) => set({ niche: e.target.value })} />}</Field><Field label="Who you help" help="Their situation and the problem you solve.">{(id) => <Textarea id={id} maxLength={3000} value={f.audience} onChange={(e) => set({ audience: e.target.value })} />}</Field></>}
      {step === 1 && <><PlatformPicker value={f.platforms} onChange={(platforms) => set({ platforms })} /><div className="grid gap-4 sm:grid-cols-2"><Field label="Posts per week" help="Pick a pace you can keep in a bad week.">{(id) => <Input id={id} type="number" required min={1} max={100} value={f.weeklyPosts} onChange={(e) => set({ weeklyPosts: Number(e.target.value) })} />}</Field><Field label="Time zone">{(id) => <ZoneSelect id={id} value={f.timezone} onChange={(timezone) => set({ timezone })} />}</Field></div></>}
      {step === 2 && <><Field label="Brand voice" help="A few words, or a paragraph you wrote and liked.">{(id) => <Textarea id={id} rows={5} maxLength={3000} value={f.brandVoice} onChange={(e) => set({ brandVoice: e.target.value })} />}</Field><Field label="Goals for this year">{(id) => <Textarea id={id} maxLength={3000} value={f.goals} onChange={(e) => set({ goals: e.target.value })} />}</Field></>}
      <div className="flex items-center gap-3">{step > 0 && <BusyButton type="button" variant="outline" onClick={() => setStep(step - 1)}>Back</BusyButton>}<BusyButton type="submit" busy={busy === "go"}>{step < 2 ? "Continue" : "Open my dashboard"}</BusyButton><button type="button" onClick={() => finish(false)} className="ml-auto text-sm text-zinc-400 hover:underline">Skip for now</button></div>
    </form>
  );
}
