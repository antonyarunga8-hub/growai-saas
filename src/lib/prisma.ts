import { PrismaClient, type Prisma } from "@prisma/client";
import { databaseUrl } from "./env";

declare global {
  var prisma: PrismaClient | undefined;
}

export const prisma = global.prisma ?? new PrismaClient({ log: ["warn", "error"], datasourceUrl: databaseUrl(process.env) });
if (process.env.NODE_ENV !== "production") global.prisma = prisma;

export type Db = PrismaClient | Prisma.TransactionClient;
export const json = (value: unknown) => JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
export const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";
