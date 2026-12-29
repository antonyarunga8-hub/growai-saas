import { readdirSync } from "node:fs";
import type { NextConfig } from "next";
import { checkEnv } from "./src/lib/env";

const dev = process.env.NODE_ENV !== "production";
// Next injects inline bootstrap scripts; a nonce would force every page to render per request, so inline stays allowed while other origins are blocked.
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' https: data: blob:", "media-src 'self' https: blob:",
  "font-src 'self'", `connect-src 'self'${dev ? " ws:" : ""}`, "form-action 'self'", "frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'",
].join("; ");

// Stop here with a clear message, not later with a confusing one. Docker and CI build without settings, so there only malformed ones count.
const { errors } = checkEnv(process.env, { complete: Boolean(process.env.VERCEL) });
if (!dev && errors.length) throw new Error(`Fix these settings, then build again:\n- ${errors.join("\n- ")}`);

const latestMigration = readdirSync("prisma/migrations", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().at(-1);

const nextConfig: NextConfig = {
  env: { LATEST_MIGRATION: latestMigration },
  // For the Docker image. Vercel packages the app itself.
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ["@prisma/client"],
  images: { unoptimized: true },
  headers: async () => [
    { source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
    ] },
    // One-time tokens live in these addresses; never pass them on as a referrer.
    ...["/reset", "/verify", "/invite"].map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "no-referrer" }] })),
  ],
  redirects: async () => [
    ["/dashboard/captions", "/dashboard/studio/caption"], ["/dashboard/ideas", "/dashboard/studio/ideas"], ["/dashboard/replies", "/dashboard/studio/replies"],
    ["/dashboard/growth", "/dashboard/director"], ["/dashboard/scheduler", "/dashboard/calendar"],
  ].map(([source, destination]) => ({ source, destination, permanent: false })),
};
export default nextConfig;
