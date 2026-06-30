import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { openai, PLAN_LIMITS } from "@/lib/openai";
import { prisma } from "@/lib/prisma";
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { niche, platform } = await req.json();
  if (!niche || !platform) return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  const plan = session.user.plan as keyof typeof PLAN_LIMITS;
  const limit = PLAN_LIMITS[plan]?.ideas ?? 5;
  if (limit !== Infinity) {
    const today = new Date(); today.setHours(0,0,0,0);
    const count = await prisma.idea.count({ where: { userId: session.user.id, createdAt: { gte: today } } });
    if (count >= limit) return NextResponse.json({ error: "Daily limit reached. Upgrade to Pro for unlimited access." }, { status: 429 });
  }
  const completion = await openai.chat.completions.create({
    model: "gpt-4o", temperature: 0.9,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: `Generate 10 unique viral content ideas for a ${niche} creator on ${platform}. Respond ONLY with valid JSON: {"ideas":[{"title":"short title","description":"1-sentence description","format":"Reel/Story/Post/Carousel"},...10 items]}` }],
  });
  const result = JSON.parse(completion.choices[0].message.content!);
  const saved = await prisma.idea.create({ data: { niche, platform, ideas: JSON.stringify(result.ideas), userId: session.user.id } });
  return NextResponse.json({ id: saved.id, ideas: result.ideas });
}
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ideas = await prisma.idea.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" }, take: 10 });
  return NextResponse.json(ideas.map((i) => ({ ...i, ideas: JSON.parse(i.ideas) })));
}
