export interface Forecast { method: string; horizonDays: number; predicted: number; low: number; high: number; backtestErrorPct: number; naiveErrorPct: number; points: number }

const fit = (xs: number[], ys: number[]) => {
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return (x: number) => my + slope * (x - mx);
};

/**
 * Linear trend, offered only when it has earned it: the model is tested on the most recent 30% of the
 * history it did not see, and is withheld when it does no better than assuming nothing changes.
 */
export function forecast(series: { day: number; value: number }[], horizonDays = 30): Forecast | null {
  if (series.length < 14) return null;
  const s = [...series].sort((a, b) => a.day - b.day);
  const cut = Math.floor(s.length * 0.7);
  const [train, test] = [s.slice(0, cut), s.slice(cut)];
  const model = fit(train.map((p) => p.day), train.map((p) => p.value));
  const last = train[train.length - 1].value;
  const errors = test.map((p) => Math.abs(model(p.day) - p.value));
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const scale = Math.max(1, mean(test.map((p) => Math.abs(p.value))));
  const error = mean(errors), naive = mean(test.map((p) => Math.abs(last - p.value)));
  if (naive === 0 || error >= naive) return null;
  const end = s[s.length - 1].day + horizonDays;
  const predicted = fit(s.map((p) => p.day), s.map((p) => p.value))(end);
  // Widen with distance beyond the span we were able to test.
  const margin = Math.max(...errors) * Math.max(1, horizonDays / Math.max(1, test[test.length - 1].day - test[0].day));
  const pct = (v: number) => Math.round((v / scale) * 1000) / 10;
  return { method: "Linear trend", horizonDays, predicted: Math.round(predicted), low: Math.max(0, Math.round(predicted - margin)), high: Math.round(predicted + margin), backtestErrorPct: pct(error), naiveErrorPct: pct(naive), points: s.length };
}
