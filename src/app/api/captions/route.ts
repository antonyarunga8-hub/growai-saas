import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { openai, PLAN_LIMITS } from "@/lib/openai";
import { prisma } from "@/lib/prisma";
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { niche, tone, platform } = await req.json();
  if (!niche || !tone || !platform) return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  const plan = session.user.plan as keyof typeof PLAN_LIMITS;
  const limit = PLAN_LIMITS[plan]?.captions ?? 5;
  if (limit !== Infinity) {
    const today = new Date(); today.setHours(0,0,0,0);
    const count = await prisma.caption.count({ where: { userId: session.user.id, createdAt: { gte: today } } });
    if (count >= limit) return NextResponse.json({ error: "Daily limit reached. Upgrade to Pro for unlimited access." }, { status: 429 });
  }
  const completion = await openai.chat.completions.create({
    model: "gpt-4o", temperature: 0.8,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: `You are a viral social media copywriter. Generate a high-performing ${platform} post for a ${niche} creator. Tone: ${tone}. Respond ONLY with valid JSON: {"hook":"attention-grabbing opening line (max 15 words)","caption":"full caption body (2-4 sentences)","hashtags":"5-8 relevant hashtags separated by spaces"}` }],
  });
  const result = JSON.parse(completion.choices[0].message.content!);
  const saved = await prisma.caption.create({ data: { niche, tone, platform, hook: result.hook, caption: result.caption, hashtags: result.hashtags, userId: session.user.id } });
  return NextResponse.json(saved);
}
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const captions = await prisma.caption.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return NextResponse.json(captions);
}
