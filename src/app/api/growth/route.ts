import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { openai, PLAN_LIMITS } from "@/lib/openai";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { niche, platform, followerCount, goal } = body;

    if (!niche || !platform || !followerCount || !goal) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const userId = session.user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { plan: true },
    });
    
    const plan = user?.plan || "FREE";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];

    // Check plan limits for growth plans
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const generationCount = await prisma.growthPlan.count({
      where: {
        userId,
        createdAt: {
          gte: today,
        },
      },
    });

    if (limits && generationCount >= (limits as any).growth) {
      return NextResponse.json(
        { error: "Daily limit reached. Please upgrade your plan." }, 
        { status: 403 }
      );
    }

    const systemPrompt = `You are an expert social media growth strategist. Generate a personalized growth strategy based on the user's input.
Return a JSON object with this exact structure:
{
  "strategy": {
    "milestones": [{"target": "string", "timeline": "string", "actions": ["string"]}],
    "contentStrategy": {
      "postingFrequency": "string",
      "bestTimes": ["string"],
      "contentMix": [{"type": "string", "percentage": number}]
    },
    "hashtagStrategy": {
      "primary": ["string"],
      "secondary": ["string"],
      "avoid": ["string"]
    },
    "engagementTips": ["string"],
    "weeklyPlan": [{"day": "string", "task": "string"}]
  }
}`;

    const userPrompt = `Generate a strategy for a creator with these details:
- Niche: ${niche}
- Platform: ${platform}
- Current Followers: ${followerCount}
- Goal: ${goal}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const resultString = completion.choices[0]?.message?.content;
    if (!resultString) {
      throw new Error("Failed to generate strategy");
    }

    const parsedResult = JSON.parse(resultString);

    await prisma.growthPlan.create({
      data: {
        userId,
        niche,
        platform,
        followerCount,
        goal,
        plan: resultString,
      },
    });

    return NextResponse.json(parsedResult);
  } catch (error: any) {
    console.error("Error in growth API:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const plans = await prisma.growthPlan.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    const parsedPlans = plans.map(plan => ({
      ...plan,
      plan: JSON.parse(plan.plan)
    }));

    return NextResponse.json(parsedPlans);
  } catch (error: any) {
    console.error("Error fetching growth plans:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
