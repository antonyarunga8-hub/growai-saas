import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { pushPublicKey, savePushSubscription } from "@/lib/push";

const endpoint = z.string().max(2000);
/** Alerts on one browser. The key identifies this server to the browser's push service. */
export const GET = route({}, async () => ({ publicKey: pushPublicKey() }));
export const POST = route({ body: z.strictObject({ endpoint, keys: z.strictObject({ p256dh: z.string().regex(/^[\w-]{87}=?$/), auth: z.string().regex(/^[\w-]{22}={0,2}$/) }) }), rate: [30, 600] }, ({ ctx, body }) => savePushSubscription(ctx.user, body));
export const DELETE = route({ body: z.strictObject({ endpoint }) }, async ({ ctx, body }) => { await prisma.pushSubscription.deleteMany({ where: { endpoint: body.endpoint, userId: ctx.user.id } }); });
