import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { ApiError, forbidden } from "./errors";
import { requestContext, requireCan, type Ctx } from "./context";
import type { Action } from "./permissions";
import { rateLimit } from "./rate-limit";

type Params = Record<string, string>;
interface Options<B extends z.ZodType | undefined> {
  /** Required workspace permission. */
  can?: Action;
  /** Platform staff only. */
  staff?: "SUPPORT" | "SUPER_ADMIN";
  body?: B;
  /** [requests, seconds] per user, or per IP on public routes. */
  rate?: [number, number];
}
type Body<B> = B extends z.ZodType ? z.infer<B> : undefined;
interface Args<B> { req: NextRequest; ctx: Ctx; params: Params; query: URLSearchParams; body: Body<B> }
type RouteContext = { params: Promise<Params> };

export const clientIp = (req: Pick<Request, "headers">) => {
  // Only for a header that the host always overwrites, such as cf-connecting-ip behind Cloudflare.
  const named = process.env.CLIENT_IP_HEADER && req.headers.get(process.env.CLIENT_IP_HEADER);
  if (named) return named;
  // Trust only the hop our own proxy appended; earlier entries are attacker-controlled.
  const hops = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return hops.at(-Number(process.env.TRUSTED_PROXY_HOPS ?? 1)) ?? "local";
};

/** Cookie-authenticated writes must come from our own origin. Bearer requests carry no ambient credentials. */
function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD"].includes(req.method) || req.headers.get("authorization")) return;
  const origin = req.headers.get("origin");
  const allowed = [req.nextUrl.host, req.headers.get("host"), process.env.NEXT_PUBLIC_APP_URL && new URL(process.env.NEXT_PUBLIC_APP_URL).host];
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && !(URL.canParse(origin) && allowed.includes(new URL(origin).host)))) {
    throw forbidden("Cross-site request blocked");
  }
}

function toResponse(error: unknown, req: NextRequest) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message, code: error.code, details: error.details }, { status: error.status });
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return NextResponse.json({
      error: `${issue.path.length ? `${issue.path.join(".")}: ` : ""}${issue.message}`, code: "invalid",
      details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    }, { status: 400 });
  }
  const code = (error as Prisma.PrismaClientKnownRequestError)?.code;
  if (code === "P2002") return NextResponse.json({ error: "A record with those details already exists", code: "conflict" }, { status: 409 });
  if (code === "P2025") return NextResponse.json({ error: "Record not found", code: "not_found" }, { status: 404 });
  const id = crypto.randomUUID();
  console.error(JSON.stringify({ level: "error", id, method: req.method, path: req.nextUrl.pathname, message: (error as Error)?.message, stack: (error as Error)?.stack }));
  return NextResponse.json({ error: "Something went wrong on our side. Please try again.", code: "internal", id }, { status: 500 });
}

/** Reads at most `max` bytes. The stated length can be missing or false, so what arrives is counted. */
export async function readLimited(req: Request, max: number) {
  const tooBig = () => new ApiError(413, `That is too large. Send at most ${max >= 1048576 ? `${Math.floor(max / 1048576)} MB` : `${Math.floor(max / 1024)} KB`}.`, "too_large");
  if (Number(req.headers.get("content-length") ?? 0) > max) throw tooBig();
  const chunks: Uint8Array[] = [], reader = req.body?.getReader();
  for (let size = 0; reader; ) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) { await reader.cancel().catch(() => {}); throw tooBig(); }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
const MAX_JSON = 2 * 1048576;
async function readBody<B extends z.ZodType | undefined>(req: NextRequest, schema: B) {
  if (!schema) return undefined as Body<B>;
  const text = (await readLimited(req, MAX_JSON)).toString("utf8");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new ApiError(400, "Request body must be valid JSON", "invalid"); }
  return schema.parse(raw) as Body<B>;
}
const respond = (result: unknown) => (result instanceof Response ? result : NextResponse.json(result ?? { ok: true }));

/** Authenticated, workspace-scoped API route. */
export function route<B extends z.ZodType | undefined = undefined>(options: Options<B>, handler: (args: Args<B>) => Promise<unknown>) {
  return async (req: NextRequest, { params }: RouteContext) => {
    try {
      assertSameOrigin(req);
      const ctx = await requestContext(req);
      if (options.staff && ctx.user.platformRole !== "SUPER_ADMIN" && ctx.user.platformRole !== options.staff) throw forbidden();
      // API keys act on workspace data only; they can never administer accounts or the platform.
      if (ctx.via === "api_key" && (options.staff || !options.can || options.can === "manage" || options.can === "owner")) throw forbidden("Not available to API keys");
      if (options.can) requireCan(ctx, options.can);
      const [limit, seconds] = options.rate ?? [300, 60];
      await rateLimit(`${options.rate ? `${req.method}${req.nextUrl.pathname}` : "api"}:${ctx.user.id}`, limit, seconds);
      return respond(await handler({ req, ctx, params: (await params) ?? {}, query: req.nextUrl.searchParams, body: await readBody(req, options.body as B) }));
    } catch (error) {
      return toResponse(error, req);
    }
  };
}

/** Unauthenticated route. A rate limit is mandatory. */
export function publicRoute<B extends z.ZodType | undefined = undefined>(options: { body?: B; rate: [number, number] }, handler: (args: Omit<Args<B>, "ctx">) => Promise<unknown>) {
  return async (req: NextRequest, { params }: RouteContext) => {
    try {
      assertSameOrigin(req);
      await rateLimit(`${req.method}${req.nextUrl.pathname}:${clientIp(req)}`, ...options.rate);
      return respond(await handler({ req, params: (await params) ?? {}, query: req.nextUrl.searchParams, body: await readBody(req, options.body as B) }));
    } catch (error) {
      return toResponse(error, req);
    }
  };
}

/** A text file to save. Streamed, because some hosts limit the size of a response held in memory. */
export const download = (text: string, contentType: string, filename: string) => new Response(new Blob([text]).stream(), { headers: { "Content-Type": contentType, "Content-Disposition": `attachment; filename="${filename}"` } });

export const pageArgs = (query: URLSearchParams, max = 100) => {
  const take = Math.min(max, Math.max(1, Number(query.get("limit")) || 25));
  const page = Math.max(1, Number(query.get("page")) || 1);
  return { take, skip: (page - 1) * take, page };
};

/** http(s) only: blocks javascript:, data: and friends wherever a user-supplied URL is rendered. */
export const httpUrl = z.string().trim().max(2000).refine((v) => URL.canParse(v) && ["http:", "https:"].includes(new URL(v).protocol), "Enter a full http(s) address");
