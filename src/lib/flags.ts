import { prisma } from "./prisma";
import { ApiError } from "./errors";

/** Operational switches a super admin can flip without a deploy. */
export const FLAGS = {
  registration: { label: "New registrations", default: true },
  ai_generation: { label: "AI generation", default: true },
  auto_publishing: { label: "Automatic publishing", default: true },
} as const;
export type Flag = keyof typeof FLAGS;
export const flagEnabled = async (key: Flag) => (await prisma.featureFlag.findUnique({ where: { key } }))?.enabled ?? FLAGS[key].default;
export async function requireFlag(key: Flag) {
  if (!(await flagEnabled(key))) throw new ApiError(503, `${FLAGS[key].label} ${key === "registration" ? "are" : "is"} paused for maintenance. Please try again later.`, "paused");
}
