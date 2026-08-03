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
    const { scenario, platform } = body;

    if (!scenario || !platform) {
      return NextResponse.json(
        { error: "Scenario and platform are required" },
        { status: 400 }
      );
    }

    // Check plan limits
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { plan: true }
    });

    const userPlan = user?.plan || "FREE";
    const dailyLimit = PLAN_LIMITS[userPlan as keyof typeof PLAN_LIMITS]?.replies || 3;

    if (userPlan === "FREE") {
      const generatedToday = await prisma.replyTemplate.count({
        where: {
          userId: session.user.id,
          createdAt: {
            gte: today,
          },
        },
      });

      if (generatedToday >= dailyLimit) {
        return NextResponse.json(
          { error: "Daily limit reached. Please upgrade to PRO for unlimited reply templates." },
          { status: 403 }
        );
      }
    }

    const systemPrompt = `You are an expert social media manager and copywriter for ${platform}. 
Generate 5 high-converting, authentic reply templates for the following scenario: '${scenario}'.
The replies should vary in tone.
Return ONLY a JSON object with this exact structure:
{
  "templates": [
    {
      "reply": "The actual text of the reply template",
      "tone": "The tone (e.g., Friendly, Professional, Casual, Enthusiastic, Witty, Empathetic, Authoritative)",
      "emoji": "A single emoji that represents this reply"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: `Platform: ${platform}\nScenario: ${scenario}`,
        },
      ],
    });

    const resultText = completion.choices[0].message.content;
    
    if (!resultText) {
      throw new Error("No response from OpenAI");
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(resultText);
    } catch (e) {
      console.error("Failed to parse OpenAI response:", resultText);
      throw new Error("Failed to parse AI response");
    }

    // Save to database
    await prisma.replyTemplate.create({
      data: {
        scenario,
        platform,
        templates: JSON.stringify(parsedResult.templates),
        userId: session.user.id,
      },
    });

    return NextResponse.json(parsedResult);
  } catch (error: any) {
    console.error("API /replies POST error:", error);
    return NextResponse.json(
      { error: error.message || "Something went wrong" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const templates = await prisma.replyTemplate.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const formattedTemplates = templates.map((t) => {
      try {
        return {
          ...t,
          templates: JSON.parse(t.templates as string),
        };
      } catch (e) {
        return {
          ...t,
          templates: [],
        };
      }
    });

    return NextResponse.json({ history: formattedTemplates });
  } catch (error: any) {
    console.error("API /replies GET error:", error);
    return NextResponse.json(
      { error: error.message || "Something went wrong" },
      { status: 500 }
    );
  }
}
