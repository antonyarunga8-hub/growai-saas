import { prisma, type Db } from "./prisma";

export async function createWorkspace(ownerId: string, name: string, db: Db = prisma) {
  return db.workspace.create({ data: { name, ownerId, memberships: { create: { userId: ownerId, role: "OWNER" } } } });
}

export async function ensureWorkspace(userId: string, name?: string | null) {
  const existing = await prisma.membership.findFirst({ where: { userId } });
  if (!existing) await createWorkspace(userId, `${name?.split(" ")[0] || "My"} workspace`);
}
