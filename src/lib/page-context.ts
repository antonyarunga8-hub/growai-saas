import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { prisma } from "./prisma";
import { resolveContext, WORKSPACE_COOKIE } from "./context";

/** Request-scoped context for server components. */
export const pageContext = cache(async () => {
  const session = await getServerSession(authOptions);
  const user = session?.user?.id ? await prisma.user.findUnique({ where: { id: session.user.id } }) : null;
  if (!user) redirect("/login");
  return resolveContext(user, "cookie", (await cookies()).get(WORKSPACE_COOKIE)?.value);
});
