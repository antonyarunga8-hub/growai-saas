"use client";
import { useCallback, useId, useState, type KeyboardEvent } from "react";
import { num } from "./kit";

export interface Point { label: string; value: number }
const H = 200, L = 44, R = 12, T = 14, B = 26;
const niceStep = (v: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); return [1, 2, 5, 10].map((m) => m * p).find((x) => x >= v)!; };
const short = (label: string) => (/^\d{4}-\d{2}-\d{2}$/.test(label) ? new Date(`${label}T00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" }) : label);

/** One series, one axis: a line for stock values over time, columns for counts per period. Always has a table twin. */
export function Chart({ title, points, kind = "line", unit = "", target, format = num }: { title: string; points: Point[]; kind?: "line" | "columns"; unit?: string; target?: { label: string; value: number }; format?: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const id = useId();
  // Drawn at its real width, so labels stay 11px on a phone instead of shrinking with the picture.
  const [W, setWidth] = useState(640);
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(200, Math.round(entry.contentRect.width))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const values = points.map((p) => p.value);
  const lowest = Math.min(...values), highest = Math.max(...values, target?.value ?? 0, 1);
  // Lines may start above zero because position, not length, carries the value. Columns never do.
  const floor = kind === "line" && lowest > highest * 0.5 ? lowest - (highest - lowest || highest * 0.1) * 0.3 : 0;
  const step = niceStep((highest - floor) / 3);
  const min = Math.floor(floor / step) * step, max = Math.max(min + step, Math.ceil(highest / step) * step);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const band = (W - L - R) / Math.max(1, points.length);
  const x = (i: number) => (kind === "columns" ? L + band * (i + 0.5) : points.length === 1 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R));
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((W - L - R) / 64))));
  const move = (clientX: number, box: DOMRect) => {
    const px = ((clientX - box.left) / box.width) * W;
    setAt(Math.min(points.length - 1, Math.max(0, kind === "columns" ? Math.floor((px - L) / band) : Math.round(((px - L) / (W - L - R)) * (points.length - 1)))));
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setAt((i) => Math.min(points.length - 1, Math.max(0, (i ?? (e.key === "ArrowRight" ? -1 : points.length)) + (e.key === "ArrowRight" ? 1 : -1)))); } };
  const barWidth = Math.min(24, band - 2);
  return (
    <figure>
      <figcaption className="mb-2 flex items-center justify-between gap-3 text-sm"><span id={id} className="font-medium text-zinc-200">{title}</span><button type="button" onClick={() => setTable(!table)} className="no-print text-xs text-zinc-400 underline-offset-4 hover:underline">{table ? "Show chart" : "Show table"}</button></figcaption>
      {table ? (
        <div className="max-h-56 overflow-auto"><table aria-labelledby={id} className="w-full text-sm tabular-nums"><tbody>{points.map((p, i) => <tr key={i} className="border-b border-zinc-800"><th scope="row" className="py-1.5 text-left font-normal text-zinc-400">{short(p.label)}</th><td className="text-right text-zinc-100">{format(p.value)}{unit}</td></tr>)}</tbody></table></div>
      ) : (
        <div ref={measure} className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} height={H} role="img" aria-labelledby={id} tabIndex={0} className="w-full touch-pan-y" onPointerMove={(e) => move(e.clientX, e.currentTarget.getBoundingClientRect())} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={onKey}>
            {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === min ? "var(--axis)" : "var(--grid)"} /><text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-zinc-400 text-[11px] tabular-nums">{format(Math.round(t))}</text></g>)}
            {points.map((p, i) => i % labelEvery === 0 && <text key={i} x={x(i)} y={H - 6} textAnchor={kind === "line" && i === 0 ? "start" : "middle"} className="fill-zinc-400 text-[11px]">{short(p.label)}</text>)}
            {kind === "columns"
              ? points.map((p, i) => { const h = y(min) - y(p.value), r = Math.min(4, h); return h > 0 && <path key={i} d={`M${x(i) - barWidth / 2},${y(min)}v${-(h - r)}q0,${-r} ${r},${-r}h${barWidth - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill="var(--chart)" opacity={at === null || at === i ? 1 : 0.55} />; })
              : <><path d={`M${points.map((p, i) => `${x(i)},${y(p.value)}`).join("L")}L${x(points.length - 1)},${y(min)}L${x(0)},${y(min)}Z`} fill="var(--chart)" opacity={0.1} /><polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--chart)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /></>}
            {target && <><line x1={L} x2={W - R} y1={y(target.value)} y2={y(target.value)} className="stroke-zinc-400" strokeWidth={1.5} strokeDasharray="6 4" /><text x={W - R} y={y(target.value) - 6} textAnchor="end" className="fill-zinc-300 text-[11px]">{target.label} {format(target.value)}</text></>}
            {kind === "line" && (() => { const i = at ?? points.length - 1; return <>{at !== null && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--axis)" />}<circle cx={x(i)} cy={y(points[i].value)} r={5} fill="var(--chart)" className="stroke-zinc-900" strokeWidth={2} /></>; })()}
          </svg>
          {at !== null && <div role="status" className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs shadow-lg" style={{ left: `${Math.min(88, Math.max(12, (x(at) / W) * 100))}%` }}><strong className="text-sm text-zinc-50">{format(points[at].value)}{unit}</strong><span className="ml-2 text-zinc-400">{short(points[at].label)}</span></div>}
        </div>
      )}
    </figure>
  );
}

/** Ranked horizontal bars; every value is printed, so no tooltip is needed. */
export function Bars({ title, rows, format = num }: { title: string; rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return <figure><figcaption className="mb-3 text-sm font-medium text-zinc-200">{title}</figcaption><ul className="space-y-3">{rows.map((r) => <li key={r.label}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-zinc-300">{r.label}{r.note && <span className="ml-2 text-xs text-zinc-500">{r.note}</span>}</span><span className="tabular-nums text-zinc-100">{format(r.value)}</span></div><div className="h-2 rounded-r" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 2 : 0, background: "var(--chart)" }} /></li>)}</ul></figure>;
}

export function Stat({ label, value, delta, note }: { label: string; value: string; delta?: number | null; note?: string }) {
  return <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"><p className="text-sm text-zinc-400">{label}</p><p className="mt-1.5 text-2xl font-semibold text-zinc-50">{value}</p>{delta != null && delta !== 0 ? <p className={delta > 0 ? "mt-1 text-xs text-emerald-400" : "mt-1 text-xs text-red-400"}>{delta > 0 ? "▲" : "▼"} {num(Math.abs(delta))} vs previous period</p> : note && <p className="mt-1 text-xs text-zinc-500">{note}</p>}</div>;
}
export function Meter({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  const share = Math.min(1, value / Math.max(1, max));
  const color = share >= 0.95 ? "#dc3c3d" : share >= 0.8 ? "#d28e05" : "var(--chart)";
  return <div><div className="mb-1.5 flex justify-between text-sm"><span className="text-zinc-300">{label}</span><span className="text-zinc-400">{text}</span></div><div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${color} 22%, transparent)` }}><div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: color }} /></div></div>;
}
