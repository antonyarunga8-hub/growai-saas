import { prisma } from "./prisma";
import { DAY } from "./dates";

interface Item { title: string; url: string; publishedAt: string; views: number; engagements: number }
const STOP = new Set("about after again also and are because been best but can could did does dont for from get gets has have here how into its just like make more most much new not now official only other our out over really should some than that the their them then there these they this those too top under video want was were what when where which while who why will with would you your".split(" "));
/** Distinct topic words of a title. */
export const topicWords = (text: string) => [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP.has(w) && !/^\d+$/.test(w)))];

/** Topics at least two public competitor titles share, that none of our own posts mention. Counted, not guessed. */
export async function competitorInsights(workspaceId: string) {
  const [competitors, own] = await Promise.all([
    prisma.competitor.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" }, include: { snapshots: { orderBy: { date: "desc" }, take: 60 } } }),
    prisma.scheduledPost.findMany({ where: { workspaceId, createdAt: { gte: new Date(Date.now() - 120 * DAY) } }, select: { title: true, content: true }, take: 500 }),
  ]);
  const covered = new Set(own.flatMap((p) => topicWords(`${p.title ?? ""} ${p.content}`)));
  const topics = new Map<string, { titles: number; views: number; example: Item }>();
  for (const c of competitors) for (const item of (c.snapshots.find((s) => (s.topContent as unknown[]).length)?.topContent ?? []) as unknown as Item[]) for (const word of topicWords(item.title)) {
    const t = topics.get(word);
    topics.set(word, { titles: (t?.titles ?? 0) + 1, views: (t?.views ?? 0) + item.views, example: !t || item.views > t.example.views ? item : t.example });
  }
  const ranked = [...topics].filter(([, t]) => t.titles >= 2).map(([topic, t]) => ({ topic, titles: t.titles, avgViews: Math.round(t.views / t.titles), example: t.example, covered: covered.has(topic) })).sort((a, b) => b.titles - a.titles || b.avgViews - a.avgViews);
  return {
    competitors: competitors.map(({ snapshots, ...c }) => ({ ...c, latest: snapshots[0] ?? null, change: snapshots.length > 1 && snapshots[0].followers != null && snapshots.at(-1)!.followers != null ? snapshots[0].followers - snapshots.at(-1)!.followers! : null, since: snapshots.at(-1)?.date ?? null })),
    topics: ranked.slice(0, 20), gaps: ranked.filter((t) => !t.covered).slice(0, 10),
  };
}
