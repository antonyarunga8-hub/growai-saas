import type { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import { verifyPassword } from "./crypto";
import { rateLimit } from "./rate-limit";
import { ensureWorkspace } from "./workspaces";
import { audit } from "./audit";
import { ApiError } from "./errors";
import { checkSecondFactor } from "./mfa";
import { flagEnabled } from "./flags";
import { clientIp } from "./http";

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Shared by web sign-in and the mobile token endpoint. */
export async function authenticate(email: string, password: string, via: string, code?: string, ip = "unknown") {
  const normalized = email.trim().toLowerCase();
  // Counted by address and account together, so a stranger guessing elsewhere cannot lock the owner out.
  // The wider limits stop one address trying many accounts, and many addresses trying one.
  await rateLimit(`login:${normalized}:${ip}`, 10, 900);
  await rateLimit(`login-ip:${ip}`, 100, 900);
  await rateLimit(`login-all:${normalized}`, 200, 900);
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid || user.suspendedAt) {
    await audit({ userId: user?.id, category: "auth", action: "login.failed", meta: { via, reason: user?.suspendedAt ? "suspended" : "credentials" } });
    return null;
  }
  if (user.mfaEnabledAt) {
    // Said only to someone who has already given the right password.
    if (!code) throw new ApiError(401, "Enter the code from your authenticator app", "mfa_required");
    if (!(await checkSecondFactor(user, code))) {
      await audit({ userId: user.id, category: "auth", action: "login.failed", meta: { via, reason: "second_factor" } });
      throw new ApiError(401, "That code is not correct. Codes change every 30 seconds.", "mfa_invalid");
    }
  }
  await audit({ userId: user.id, category: "auth", action: "login.success", meta: { via } });
  return user;
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    ...(googleConfigured()
      ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! })]
      : []),
    CredentialsProvider({
      name: "Email",
      credentials: { email: { type: "email" }, password: { type: "password" }, code: { type: "text" } },
      authorize: async (c, req) => {
        if (!c?.email || !c.password) return null;
        // next-auth passes the message of a thrown error to the sign-in page, so it carries the code.
        const user = await authenticate(c.email, c.password, "web", c.code || undefined, clientIp({ headers: new Headers(req.headers as Record<string, string>) })).catch((e) => { throw e instanceof ApiError && e.code?.startsWith("mfa") ? new Error(e.code) : e; });
        return user && { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  // Password sign-in requires JWT sessions. Revocation still works: sessionVersion is checked on every request.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  events: {
    createUser: async ({ user }) => ensureWorkspace(user.id, user.name),
    signIn: async ({ user, account }) => {
      if (account?.provider !== "credentials") await audit({ userId: user.id, category: "auth", action: "login.success", meta: { via: account?.provider } });
    },
  },
  callbacks: {
    signIn: async ({ user, account }) => {
      const row = user.id ? await prisma.user.findUnique({ where: { id: user.id }, select: { suspendedAt: true } }) : null;
      // Signing in with Google for the first time creates an account, so it follows the same switch as the form.
      if (!row && account?.provider !== "credentials" && !(await flagEnabled("registration"))) return "/login?error=RegistrationPaused";
      return !row?.suspendedAt;
    },
    jwt: async ({ token, user }) => {
      if (user) {
        const row = await prisma.user.findUnique({ where: { id: user.id }, select: { sessionVersion: true } });
        token.uid = user.id;
        token.sv = row?.sessionVersion ?? 0;
      }
      return token;
    },
    session: async ({ session, token }) => {
      const user = token.uid ? await prisma.user.findUnique({ where: { id: token.uid } }) : null;
      if (!user || user.suspendedAt || user.sessionVersion !== token.sv) return { ...session, user: undefined as never };
      session.user = { id: user.id, name: user.name, email: user.email, image: user.image, plan: user.plan };
      return session;
    },
  },
};
