import { prisma, json, type Db } from "./prisma";

export interface AuditEntry {
  workspaceId?: string | null; userId?: string | null;
  category: "auth" | "security" | "data" | "billing" | "admin";
  action: string; targetType?: string; targetId?: string; meta?: Record<string, unknown>;
}
export const audit = (entry: AuditEntry, db: Db = prisma) =>
  db.auditLog.create({ data: { ...entry, meta: json(entry.meta ?? {}) } });
