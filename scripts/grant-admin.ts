import { prisma } from "../src/lib/prisma";

/** npm run admin:grant -- someone@example.com   (the only way to create the first super admin) */
async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error("Usage: npm run admin:grant -- <email>");
  await prisma.user.update({ where: { email }, data: { platformRole: "SUPER_ADMIN" } });
  await prisma.auditLog.create({ data: { category: "admin", action: "super_admin.granted", meta: { email, via: "cli" } } });
  console.log(`${email} is now a super admin.`);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
