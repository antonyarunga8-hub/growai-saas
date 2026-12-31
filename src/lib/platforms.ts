export const PLATFORMS = ["Instagram", "TikTok", "Facebook", "LinkedIn", "YouTube", "X", "Reddit", "Threads"] as const;
export type Platform = (typeof PLATFORMS)[number];
