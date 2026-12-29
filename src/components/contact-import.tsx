"use client";
import { useState, type ChangeEvent } from "react";
import { api } from "@/lib/client";
import { BusyButton, Modal, Note, useAction } from "./kit";
import { Button } from "./ui/button";

interface Result { created: number; existing: number; failed: number; errors: { row: number; message: string }[]; ignored: string[] }
const people = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "contact" : "contacts"}`;
/** Checks the file first and shows what would happen. Nothing is saved until the second step. */
export function ContactImport({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { busy, run } = useAction(), [file, setFile] = useState<{ name: string; csv: string } | null>(null), [result, setResult] = useState<Result | null>(null), [saved, setSaved] = useState(false);
  const close = () => { setFile(null); setResult(null); setSaved(false); onClose(); };
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]; e.target.value = ""; if (!picked) return;
    const csv = await picked.text(); setFile({ name: picked.name, csv }); setResult(null);
    const checked = await run("check", () => api<Result>("crm/import", "POST", { csv, dryRun: true })); if (checked) setResult(checked);
  };
  const save = async () => { const done = await run("save", () => api<Result>("crm/import", "POST", { csv: file!.csv })); if (done) { setResult(done); setSaved(true); onDone(); } };
  return <Modal open={open} onClose={close} title="Import contacts"><div className="space-y-4 text-sm text-zinc-300">
    {!saved && <><p>Choose a CSV file with a column called Name. Email, Phone, Stage, Tags, Company and the other contact fields are read when their columns are there. People whose email you already have are left as they are.</p>
      <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-zinc-700 px-4 font-medium text-zinc-200 focus-within:ring-2 focus-within:ring-violet-500 hover:bg-zinc-800">{file ? "Choose another file" : "Choose a file"}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={choose} /></label></>}
    {file && <p className="text-zinc-400">{busy === "check" ? `Checking ${file.name}` : file.name}</p>}
    {result && <div role="status" className="space-y-3"><p className="font-medium text-zinc-100">{saved ? `${people(result.created)} added` : `${people(result.created)} will be added`}</p>
      {result.existing > 0 && <p>{people(result.existing)} already here or repeated in the file, not changed.</p>}
      {result.ignored.length > 0 && <p>Columns not used: {result.ignored.join(", ")}</p>}
      {result.failed > 0 && <Note tone="warn"><p>{result.failed} {result.failed === 1 ? "row was" : "rows were"} left out:</p><ul className="mt-1 list-disc pl-5">{result.errors.map((e) => <li key={e.row}>Row {e.row}. {e.message}</li>)}</ul></Note>}
      {!saved && <p className="text-xs text-zinc-500">Only import people who may be contacted by you. They count as new contacts on the day you import them.</p>}</div>}
    <div className="flex justify-end gap-2"><Button variant="ghost" onClick={close}>{saved ? "Close" : "Cancel"}</Button>{!saved && <BusyButton busy={busy === "save"} disabled={!result?.created} onClick={save}>{result?.created ? `Add ${people(result.created)}` : "Add contacts"}</BusyButton>}</div>
  </div></Modal>;
}
