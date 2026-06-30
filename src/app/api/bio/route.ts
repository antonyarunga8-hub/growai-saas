import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const bio = await prisma.bioPage.findUnique({ where: { userId: session.user.id }, include: { links: { orderBy: { order: "asc" } } } });
  return NextResponse.json(bio);
}
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { username, name, bio: bioText, links } = await req.json();
  if (!username) return NextResponse.json({ error: "Username required" }, { status: 400 });
  const existing = await prisma.bioPage.findUnique({ where: { username } });
  if (existing && existing.userId !== session.user.id) return NextResponse.json({ error: "Username taken" }, { status: 409 });
  const bioPage = await prisma.bioPage.upsert({
    where: { userId: session.user.id },
    create: { username, name, bio: bioText, userId: session.user.id, links: { create: (links || []).map((l: any, i: number) => ({ title: l.title, url: l.url, emoji: l.emoji, order: i })) } },
    update: { username, name, bio: bioText, links: { deleteMany: {}, create: (links || []).map((l: any, i: number) => ({ title: l.title, url: l.url, emoji: l.emoji, order: i })) } },
    include: { links: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json(bioPage);
}
