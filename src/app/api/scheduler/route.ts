import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PLAN_LIMITS } from "@/lib/openai";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { content, platform, scheduledAt, hashtags } = await req.json();

    if (!content || !platform || !scheduledAt) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { plan: true }
    });
    const userPlan = user?.plan || "FREE";

    if (userPlan === "FREE") {
      const scheduledCount = await prisma.scheduledPost.count({
        where: { userId: session.user.id, status: "scheduled" }
      });
      const limit = PLAN_LIMITS.FREE.scheduler;
      if (scheduledCount >= limit) {
        return NextResponse.json({ error: "Plan limit reached. Upgrade to Pro for unlimited scheduling." }, { status: 403 });
      }
    }

    const post = await prisma.scheduledPost.create({
      data: {
        content,
        platform,
        scheduledAt: new Date(scheduledAt),
        hashtags: hashtags || null,
        status: "scheduled",
        userId: session.user.id
      }
    });

    return NextResponse.json(post);
  } catch (error) {
    console.error("POST /api/scheduler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const posts = await prisma.scheduledPost.findMany({
      where: { userId: session.user.id },
      orderBy: { scheduledAt: 'asc' }
    });

    return NextResponse.json(posts);
  } catch (error) {
    console.error("GET /api/scheduler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Missing post ID" }, { status: 400 });
    }

    const post = await prisma.scheduledPost.findUnique({ where: { id } });
    if (!post || post.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found or unauthorized" }, { status: 404 });
    }

    await prisma.scheduledPost.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/scheduler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, status } = await req.json();
    if (!id || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!["scheduled", "posted", "draft"].includes(status)) {
       return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const post = await prisma.scheduledPost.findUnique({ where: { id } });
    if (!post || post.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found or unauthorized" }, { status: 404 });
    }

    const updatedPost = await prisma.scheduledPost.update({
      where: { id },
      data: { status }
    });

    return NextResponse.json(updatedPost);
  } catch (error) {
    console.error("PATCH /api/scheduler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
