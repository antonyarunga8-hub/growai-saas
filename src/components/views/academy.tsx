"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { api, useApi } from "@/lib/client";
import type { Course } from "@/lib/academy";
import { Async, BusyButton, Field, PageHeader, Section, useAction } from "../kit";
import { Meter } from "../charts";
import { Textarea } from "../ui/textarea";

interface Progress { lessonId: string; assignment: string | null; completedAt: string }
export function AcademyView() {
  const res = useApi<{ courses: Course[]; progress: Progress[]; recommended: string | null }>("academy");
  const open = useSearchParams().get("lesson");
  return <Async of={res}>{(d) => {
    const lessons = d.courses.flatMap((c) => c.lessons);
    const lesson = lessons.find((l) => l.id === open);
    const done = new Set(d.progress.map((p) => p.lessonId));
    if (lesson) { const next = lessons[lessons.indexOf(lesson) + 1]; return <LessonPage key={lesson.id} lesson={lesson} saved={d.progress.find((p) => p.lessonId === lesson.id)} next={next?.id} onDone={res.reload} />; }
    const recommended = lessons.find((l) => l.id === d.recommended);
    return (
      <>
        <PageHeader title="Academy" description="Short lessons, each ending with something to do in your own workspace." />
        <div className="mb-8 max-w-md"><Meter label="Your progress" value={lessons.filter((l) => done.has(l.id)).length} max={lessons.length} text={`${lessons.filter((l) => done.has(l.id)).length} of ${lessons.length} lessons`} /></div>
        {recommended && <Section className="mb-8"><p className="text-sm text-zinc-400">Next for you</p><Link href={`/dashboard/academy?lesson=${recommended.id}`} className="mt-1 block text-lg font-semibold text-zinc-50 hover:underline">{recommended.title}</Link><p className="mt-1 text-sm text-zinc-400">{recommended.minutes} minutes</p></Section>}
        <div className="space-y-8">{d.courses.map((c) => <section key={c.key}><h2 className="text-lg font-semibold text-zinc-50">{c.title}</h2><p className="mb-3 text-sm text-zinc-400">{c.summary}</p><ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">{c.lessons.map((l) => <li key={l.id}><Link href={`/dashboard/academy?lesson=${l.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-800/60">{done.has(l.id) ? <CheckCircle2 size={18} className="text-emerald-400" aria-label="Completed" /> : <Circle size={18} className="text-zinc-600" aria-label="Not completed" />}<span className="flex-1 text-zinc-100">{l.title}</span><span className="text-sm text-zinc-500">{l.minutes} min</span></Link></li>)}</ul></section>)}</div>
      </>);
  }}</Async>;
}
function LessonPage({ lesson: l, saved, next, onDone }: { lesson: Course["lessons"][number]; saved?: Progress; next?: string; onDone: () => void }) {
  const [text, setText] = useState(saved?.assignment ?? "");
  const { busy, run } = useAction();
  return <article className="mx-auto max-w-2xl"><p className="mb-3 text-sm"><Link href="/dashboard/academy" className="text-violet-400 hover:underline">Academy</Link></p><PageHeader title={l.title} description={`${l.minutes} minutes${l.platform ? `, ${l.platform}` : ""}`} />
    <div className="space-y-4 text-lg leading-relaxed text-zinc-300">{l.body.map((p) => <p key={p}>{p}</p>)}</div>
    <Section title="Your turn" className="mt-8"><p className="mb-4 text-zinc-300">{l.assignment}</p><Field label="Your notes" help="Only you can see these.">{(id) => <Textarea id={id} rows={5} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />}</Field><div className="mt-4 flex flex-wrap items-center gap-4"><BusyButton busy={busy === "done"} onClick={async () => { await run("done", () => api("academy", "POST", { lessonId: l.id, ...(text && { assignment: text }) }), saved ? "Notes saved" : "Lesson completed"); onDone(); }}>{saved ? "Save notes" : "Mark as done"}</BusyButton>{l.tool && <Link href={l.tool.href} className="text-sm text-violet-400 hover:underline">{l.tool.label}</Link>}{next && <Link href={`/dashboard/academy?lesson=${next}`} className="ml-auto text-sm text-violet-400 hover:underline">Next lesson</Link>}</div></Section></article>;
}
