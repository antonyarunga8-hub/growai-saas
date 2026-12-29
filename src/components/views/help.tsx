"use client";
import Link from "next/link";
import { Async, PageHeader, Section } from "../kit";
import { Meter } from "../charts";
import { TourList, useTours } from "../tour";

export function HelpView() {
  const tours = useTours();
  return <><PageHeader title="Guided tours" description="Each tour walks through the real screens. Stop whenever you like and continue later." />
    <Async of={tours}>{(d) => { const done = d.progress.filter((p) => p.status === "completed").length; return <div className="max-w-3xl space-y-6"><div className="max-w-md"><Meter label="Tours finished" value={done} max={d.tutorials.length} text={`${done} of ${d.tutorials.length}`} /></div><Section><TourList tours={d.tutorials} /></Section><p className="text-sm text-zinc-400">Want to learn marketing itself? Try the <Link href="/dashboard/academy" className="text-violet-400 hover:underline">academy</Link>. Something not working? <Link href="/dashboard/support" className="text-violet-400 hover:underline">Ask support</Link>.</p></div>; }}</Async></>;
}
