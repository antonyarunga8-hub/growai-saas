import { download, route } from "@/lib/http";
import { exportAccount } from "@/lib/account";
import { audit } from "@/lib/audit";

export const GET = route({ rate: [5, 3600] }, async ({ ctx }) => {
  const data = await exportAccount(ctx.user.id);
  await audit({ userId: ctx.user.id, category: "data", action: "account.exported" });
  return download(JSON.stringify(data, null, 2), "application/json", "growai-export.json");
});
