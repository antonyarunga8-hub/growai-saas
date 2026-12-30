import type { Platform } from "../platforms";

/**
 * What each integration in this codebase can do, and what the platform requires first. "auto" means an
 * adapter exists; "assisted" means GrowAI reminds you and hands over the content to post yourself.
 * Safe to import from client code.
 */
export interface Capability {
  text: "auto" | "assisted"; image: "auto" | "assisted"; video: "auto" | "assisted";
  followers: boolean; postMetrics: boolean; watchTime: boolean;
  comments: boolean; directMessages: false;
  /** Hard limits checked before anything is scheduled. */
  maxChars: number; /** An image or a video. */ requiresImage?: boolean; requiresTitle?: boolean;
  requirement: string;
  env: [string, string];
}
export const CAPABILITIES: Record<Platform, Capability> = {
  Instagram: { text: "assisted", image: "auto", video: "auto", followers: true, postMetrics: true, watchTime: false, comments: true, directMessages: false, maxChars: 2200, requiresImage: true, env: ["META_APP_ID", "META_APP_SECRET"], requirement: "Professional account linked to a Facebook Page, and Meta App Review for public use. Every post needs an image or a video at a public link. A video is posted as a reel." },
  TikTok: { text: "assisted", image: "assisted", video: "assisted", followers: true, postMetrics: false, watchTime: false, comments: false, directMessages: false, maxChars: 2200, env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"], requirement: "TikTok keeps API posts private until the app passes an audit, so GrowAI uses assisted publishing." },
  Facebook: { text: "auto", image: "auto", video: "auto", followers: true, postMetrics: true, watchTime: false, comments: true, directMessages: false, maxChars: 63206, env: ["META_APP_ID", "META_APP_SECRET"], requirement: "Facebook Pages only (not personal profiles), and Meta App Review for public use." },
  LinkedIn: { text: "auto", image: "assisted", video: "assisted", followers: false, postMetrics: false, watchTime: false, comments: false, directMessages: false, maxChars: 3000, env: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"], requirement: "Personal profile posting through 'Share on LinkedIn'. LinkedIn does not share member analytics at this access level." },
  YouTube: { text: "assisted", image: "assisted", video: "assisted", followers: true, postMetrics: false, watchTime: true, comments: true, directMessages: false, maxChars: 5000, env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], requirement: "YouTube Data and Analytics APIs enabled, and Google verification for public use. Upload videos in YouTube Studio." },
  X: { text: "auto", image: "assisted", video: "assisted", followers: true, postMetrics: true, watchTime: false, comments: false, directMessages: false, maxChars: 280, env: ["X_CLIENT_ID", "X_CLIENT_SECRET"], requirement: "An X developer app with API access. X charges for API usage." },
  Reddit: { text: "auto", image: "assisted", video: "assisted", followers: false, postMetrics: false, watchTime: false, comments: false, directMessages: false, maxChars: 40000, requiresTitle: true, env: ["REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET"], requirement: "Posts go to your own profile only. Post to communities by hand so you can follow each one's rules." },
  Threads: { text: "auto", image: "auto", video: "auto", followers: true, postMetrics: false, watchTime: false, comments: false, directMessages: false, maxChars: 500, env: ["THREADS_APP_ID", "THREADS_APP_SECRET"], requirement: "A Threads app from Meta, with App Review for public use." },
};

/** X counts every link as 23 characters. */
const length = (platform: Platform, text: string) => [...(platform === "X" ? text.replace(/https?:\/\/\S+/g, "x".repeat(23)) : text)].length;

export interface PostDraft { platform: Platform; content: string; hashtags?: string | null; title?: string | null; mediaUrl?: string | null; linkUrl?: string | null; mode: string }
export const composeText = (p: Pick<PostDraft, "content" | "hashtags" | "linkUrl">) => [p.content, p.linkUrl, p.hashtags].filter(Boolean).join("\n\n");

/** Told by the ending of the link. Links to our own library always carry it. */
export const isVideo = (url?: string | null) => /\.(mp4|mov|m4v)(?:[?#]|$)/i.test(url ?? "");

/** Returns the problems that would make the platform reject this post. */
export function validatePost(p: PostDraft): string[] {
  const cap = CAPABILITIES[p.platform];
  const problems: string[] = [];
  const used = length(p.platform, composeText(p));
  if (used > cap.maxChars) problems.push(`${p.platform} allows ${cap.maxChars} characters; this post uses ${used}.`);
  if (p.mode === "auto") {
    if (cap.requiresImage && !p.mediaUrl) problems.push(`${p.platform} needs an image or a video to publish automatically.`);
    if (cap.requiresTitle && !p.title) problems.push(`${p.platform} needs a title.`);
    const kind = !p.mediaUrl ? "text" : isVideo(p.mediaUrl) ? "video" : "image";
    if (cap[kind] !== "auto") problems.push(`${p.platform} ${kind} posts cannot be published automatically. Choose a reminder instead.`);
  }
  return problems;
}
