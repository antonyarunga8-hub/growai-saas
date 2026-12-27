"use client";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/client";
import type { Field as FieldDef, ResourceDef } from "@/lib/resources/definitions";
import { BusyButton, Field, humanize, Note, Toggle } from "./kit";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select } from "./ui/select";
import { Textarea } from "./ui/textarea";

export type Row = Record<string, unknown> & { id: string };
type Draft = Record<string, string | boolean>;
const asInput = (f: FieldDef, v: unknown): string | boolean => {
  if (f.type === "bool") return Boolean(v ?? f.default);
  if (v == null) return f.default != null && f.type !== "money" ? String(f.default) : "";
  if (f.type === "money") return String(Number(v) / 100);
  if (f.type === "date") return String(v).slice(0, 10);
  if (f.type === "tags") return (v as string[]).join(", ");
  return String(v);
};
const toPayload = (f: FieldDef, v: string | boolean) => {
  if (typeof v === "boolean") return v;
  const s = v.trim();
  if (f.type === "tags") return s ? s.split(",").map((t) => t.trim()).filter(Boolean) : [];
  if (f.type === "money") return Math.round(Number(s || 0) * 100);
  if (s === "") return f.required ? "" : f.default !== undefined ? undefined : null;
  return f.type === "number" ? Number(s) : s;
};

export function RelationSelect({ resource, label, value, onChange, id }: { resource: string; label: string; value: string; onChange: (v: string) => void; id?: string }) {
  const { data } = useApi(resource === "members" ? "members" : `r/${resource}?limit=200&sort=createdAt`);
  const items: Row[] = resource === "members" ? (data?.members ?? []).map((m: Row) => ({ ...m, id: m.userId })) : data?.items ?? [];
  return <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}><option value="">None</option>{value && !items.some((i) => i.id === value) && <option value={value}>{data ? "Current selection" : "Loading…"}</option>}{items.map((i) => <option key={i.id} value={i.id}>{String(i[label] ?? i.id)}</option>)}</Select>;
}

export function RecordForm({ def, record, preset = {}, onSaved, onCancel }: { def: ResourceDef; record?: Row; preset?: Record<string, unknown>; onSaved: (r: Row) => void; onCancel: () => void }) {
  const fields = def.fields.filter((f) => !f.readOnly);
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(fields.map((f) => [f.name, asInput(f, record?.[f.name] ?? preset[f.name])])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (name: string, v: string | boolean) => setDraft((d) => ({ ...d, [name]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    // On edit, send only what changed, so two people editing different fields do not undo each other.
    const changed = fields.filter((f) => !record || draft[f.name] !== asInput(f, record[f.name]));
    const body = Object.fromEntries(changed.map((f) => [f.name, toPayload(f, draft[f.name])]).filter(([, v]) => v !== undefined));
    try { onSaved(await api(record ? `r/${def.key}/${record.id}` : `r/${def.key}`, record ? "PATCH" : "POST", body)); }
    catch (x) { setError((x as Error).message); setSaving(false); }
  };
  const control = (f: FieldDef, id: string) => {
    const v = String(draft[f.name] ?? "");
    const common = { id, value: v, required: f.required, onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) };
    switch (f.type) {
      case "long": return <Textarea {...common} rows={f.name === "body" ? 9 : 4} maxLength={f.max ?? 10_000} />;
      case "select": return <Select {...common}>{(f.default === undefined && !f.required) && <option value="">Not set</option>}{f.options!.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}</Select>;
      case "relation": return <RelationSelect id={id} resource={f.relation!.resource} label={f.relation!.label} value={v} onChange={(x) => set(f.name, x)} />;
      case "money": return <Input {...common} type="number" min={0} step="0.01" inputMode="decimal" />;
      case "number": return <Input {...common} type="number" min={f.min} max={f.max} step={1} />;
      case "date": return <Input {...common} type="date" />;
      default: return <Input {...common} type={f.type === "email" ? "email" : f.type === "url" ? "url" : "text"} placeholder={f.type === "url" ? "https://" : f.type === "tags" ? "Separate with commas" : undefined} />;
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Note tone="error">{error}</Note>}
      {fields.map((f) => f.type === "bool" ? <Toggle key={f.name} label={f.label} help={f.help} checked={Boolean(draft[f.name])} onChange={(v) => set(f.name, v)} /> : <Field key={f.name} label={f.label} help={f.help} required={f.required}>{(id) => control(f, id)}</Field>)}
      <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={onCancel}>Cancel</Button><BusyButton type="submit" busy={saving}>{record ? "Save changes" : `Add ${def.label.toLowerCase()}`}</BusyButton></div>
    </form>
  );
}
