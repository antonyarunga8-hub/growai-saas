export const DAY = 86_400_000;
const offsetMs = (at: Date, timeZone: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at.getTime() / 1000) * 1000;
};
export const isTimeZone = (tz: string) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } };

export const addMonthsClamped = (y: number, m: number, d: number) => Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate());

/** Next occurrence at the same local wall-clock time, so a 9:00 post stays at 9:00 across daylight-saving changes. */
export function nextOccurrence(from: Date, every: string, timeZone: string, anchorDay?: number) {
  const local = new Date(from.getTime() + offsetMs(from, timeZone));
  if (every === "monthly") {
    const [y, m] = [local.getUTCFullYear(), local.getUTCMonth() + 1];
    const day = addMonthsClamped(y, m, anchorDay ?? local.getUTCDate());
    local.setUTCDate(1); local.setUTCMonth(m); local.setUTCDate(day);
  } else local.setUTCDate(local.getUTCDate() + (every === "weekly" ? 7 : 1));
  const guess = new Date(local.getTime() - offsetMs(from, timeZone));
  return new Date(local.getTime() - offsetMs(guess, timeZone));
}
export const localDay = (at: Date, timeZone: string) => new Date(at.getTime() + offsetMs(at, timeZone)).getUTCDate();
export const localParts = (at: Date, timeZone: string) => { const d = new Date(at.getTime() + offsetMs(at, timeZone)); return { weekday: d.getUTCDay(), hour: d.getUTCHours() }; };
/** Monday 00:00 UTC. */
export const startOfWeek = (at = new Date()) => { const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate())); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d; };
export const utcDay = (at = new Date()) => new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
/** Value for <input type="datetime-local"> showing the workspace's own clock, and back again. */
export const toZonedInput = (at: Date | string, timeZone: string) => { const d = new Date(at); return new Date(d.getTime() + offsetMs(d, timeZone)).toISOString().slice(0, 16); };
export function fromZonedInput(value: string, timeZone: string) {
  const wall = new Date(`${value.slice(0, 16)}:00Z`);
  const guess = new Date(wall.getTime() - offsetMs(wall, timeZone));
  return new Date(wall.getTime() - offsetMs(guess, timeZone));
}
