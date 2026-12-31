type Env = Record<string, string | undefined>;
const REQUIRED = ["DATABASE_URL", "DIRECT_URL", "NEXTAUTH_URL", "NEXT_PUBLIC_APP_URL", "NEXTAUTH_SECRET", "ENCRYPTION_KEY"];
/** Settings that only work together. */
const GROUPS: Record<string, string[]> = {
  "Media storage": ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"],
  "Google sign-in": ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  "Email": ["RESEND_API_KEY", "EMAIL_FROM"],
  "Payments": ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRO_PRICE_ID", "STRIPE_AGENCY_PRICE_ID"],
};
const isPreview = (env: Env) => env.VERCEL_ENV === "preview";
const parse = (v?: string) => (v && URL.canParse(v) ? new URL(v) : null);
/** Host, user and name identify a database; a pooler and its direct address count as the same one. */
const identity = (v?: string) => { const u = parse(v); return u && [u.hostname.replace("-pooler", ""), u.username, u.pathname].join("|"); };

/** Previews never touch the production database, even when the host gives them its address. */
export const databaseUrl = (env: Env) => (isPreview(env) ? env.PREVIEW_DATABASE_URL : env.DATABASE_URL);

/** Problems with the settings, by name. Values are never included, because this ends up in build logs. */
export function checkEnv(env: Env, { complete }: { complete: boolean }) {
  const errors: string[] = [], warnings: string[] = [];
  const preview = isPreview(env);
  if (complete) for (const k of REQUIRED) if (!env[k] && !(preview && ["DATABASE_URL", "DIRECT_URL"].includes(k))) errors.push(`${k} is not set`);
  for (const k of ["NEXTAUTH_URL", "NEXT_PUBLIC_APP_URL"]) {
    if (!env[k]) continue;
    const u = parse(env[k]);
    if (!u || !["http:", "https:"].includes(u.protocol) || u.pathname !== "/" || u.search || u.hash) errors.push(`${k} must be a full address with no path, such as https://app.example.com`);
    else if (u.protocol === "http:" && !["localhost", "127.0.0.1"].includes(u.hostname)) errors.push(`${k} must start with https://`);
  }
  const [auth, app] = [parse(env.NEXTAUTH_URL), parse(env.NEXT_PUBLIC_APP_URL)];
  if (auth && app && auth.origin !== app.origin) errors.push("NEXTAUTH_URL and NEXT_PUBLIC_APP_URL must be the same address");
  for (const k of ["DATABASE_URL", "DIRECT_URL", "PREVIEW_DATABASE_URL"]) if (env[k] && !["postgresql:", "postgres:"].includes(parse(env[k])?.protocol ?? "")) errors.push(`${k} must be a PostgreSQL address`);
  if (preview) {
    if (!env.PREVIEW_DATABASE_URL) errors.push("PREVIEW_DATABASE_URL is not set. Previews need a database of their own");
    else if ([env.DATABASE_URL, env.DIRECT_URL].some((v) => v && identity(v) === identity(env.PREVIEW_DATABASE_URL))) errors.push("PREVIEW_DATABASE_URL is the production database");
  }
  if (env.ENCRYPTION_KEY && Buffer.from(env.ENCRYPTION_KEY, "base64").length !== 32) errors.push("ENCRYPTION_KEY must be 32 bytes in base64: openssl rand -base64 32");
  for (const [name, keys] of Object.entries(GROUPS)) {
    const missing = keys.filter((k) => !env[k]);
    if (missing.length && missing.length < keys.length) errors.push(`${name} is half set up: ${missing.join(", ")} missing`);
    else if (missing.length && complete) warnings.push(`${name} is off`);
  }
  if (complete && !env.OPENAI_API_KEY) warnings.push("AI features are off");
  if (complete && !env.CRON_SECRET) warnings.push("CRON_SECRET is not set. Scheduled posts need it, or a worker process");
  if (complete && !env.NEXT_PUBLIC_SUPPORT_EMAIL) warnings.push("NEXT_PUBLIC_SUPPORT_EMAIL is not set. The legal pages have no contact address");
  return { errors, warnings };
}
