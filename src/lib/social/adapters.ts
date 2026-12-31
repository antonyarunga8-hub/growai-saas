import type { Platform } from "../platforms";
import { CAPABILITIES } from "./capabilities";
import { PermanentError } from "../jobs/queue";

/** The request may have reached the platform. Retrying could post twice, so a person must check. */
export class UncertainError extends Error {}
export class AuthError extends PermanentError {}

export interface Tokens { accessToken: string; refreshToken?: string; expiresIn?: number; scopes?: string[] }
export interface ConnectedProfile extends Tokens { externalId: string; handle: string; displayName?: string; avatarUrl?: string; meta?: Record<string, unknown> }
export interface AccountRef { externalId: string; handle: string; accessToken: string; meta: Record<string, unknown> }
export interface OutgoingPost { text: string; title?: string | null; mediaUrl?: string | null; /** mediaUrl is a video, not an image. */ video?: boolean; linkUrl?: string | null }
export interface Published { externalId: string; url?: string }
export interface Metrics { followers?: number; reach?: number; impressions?: number; engagements?: number; watchMinutes?: number }
export interface PostStats { reach?: number; impressions?: number; likes?: number; comments?: number; shares?: number }
export interface IncomingComment { threadId: string; externalId: string; author: string; body: string; sentAt: Date; subject?: string; own?: boolean }

export interface Adapter {
  pkce?: boolean;
  authorizeUrl(a: { state: string; redirectUri: string; challenge: string }): string;
  /** One sign-in can yield several accounts (a person may manage several Pages). */
  exchange(a: { code: string; redirectUri: string; verifier: string }): Promise<ConnectedProfile[]>;
  refresh?(refreshToken: string): Promise<Tokens>;
  publish?(account: AccountRef, post: OutgoingPost): Promise<Published>;
  metrics?(account: AccountRef): Promise<Metrics>;
  postStats?(account: AccountRef, postId: string): Promise<PostStats>;
  comments?(account: AccountRef): Promise<IncomingComment[]>;
  reply?(account: AccountRef, threadId: string, text: string): Promise<{ externalId: string }>;
}

const GRAPH = () => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v26.0"}`;
const LINKEDIN_VERSION = () => process.env.LINKEDIN_API_VERSION || "202609";
const THREADS = "https://graph.threads.net";
const X = "https://api.x.com/2";
const USER_AGENT = "web:growai:v1.0";

export function platformCredentials(platform: Platform): [string, string] | null {
  const [id, secret] = CAPABILITIES[platform].env.map((k) => process.env[k] ?? "");
  return id && secret ? [id, secret] : null;
}
const creds = (p: Platform) => platformCredentials(p) ?? (() => { throw new PermanentError(`${p} is not configured on this server`); })();
const basic = (p: Platform) => `Basic ${Buffer.from(creds(p).map(encodeURIComponent).join(":")).toString("base64")}`;
const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Req { method?: string; token?: string; headers?: Record<string, string>; form?: Record<string, string>; json?: unknown; /** This call publishes something. */ commits?: boolean }

async function call(url: string, { method, token, headers, form, json, commits }: Req = {}): Promise<{ data: Json; headers: Headers }> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: method ?? (form || json ? "POST" : "GET"),
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(json ? { "Content-Type": "application/json" } : {}), ...headers },
      body: form ? new URLSearchParams(form) : json ? JSON.stringify(json) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    if (commits) throw new UncertainError("The connection dropped while publishing");
    throw e;
  }
  const raw = await res.text();
  let data: Json = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* non-JSON error page */ }
  if (res.ok && !(data.error && data.error.code && data.error.code !== "ok")) return { data, headers: res.headers };
  const message = String(data.error?.message ?? data.error_description ?? data.detail ?? data.message ?? data.title ?? `HTTP ${res.status}`).slice(0, 300);
  if (res.status === 401 || data.error?.code === 190) throw new AuthError(`Access was rejected: ${message}. Reconnect the account.`);
  if (commits && res.status >= 500) throw new UncertainError(`The platform failed while publishing: ${message}`);
  if (res.status === 429 || res.status >= 500) throw new Error(message);
  throw new PermanentError(message);
}

const oauthTokens = (d: Json): Tokens => ({ accessToken: d.access_token, refreshToken: d.refresh_token, expiresIn: d.expires_in, scopes: d.scope ? String(d.scope).split(/[ ,]+/) : undefined });
const seg = encodeURIComponent;

/** Meta fetches and converts media before it can be posted. Nothing is public yet, so waiting and starting again are both safe. */
async function untilReady(url: string, field: "status" | "status_code", token: string, platform: string, video?: boolean) {
  const [tries, pause] = video ? [18, 15_000] : [10, 2000]; // up to 4.5 minutes for a video, inside the ten a job may take
  for (let i = 0; ; i++) {
    const { data } = await call(`${url}?fields=${field}`, { token });
    if (data[field] === "FINISHED") return;
    if (data[field] === "ERROR" || data[field] === "EXPIRED") throw new PermanentError(`${platform} could not process the ${video ? "video. Use an MP4 (H.264, AAC sound) of 3 seconds or more" : "image. Use a JPEG"} at a public link.`);
    if (i >= tries) throw new Error(`${platform} is still processing the ${video ? "video" : "image"}`);
    await new Promise((r) => setTimeout(r, pause));
  }
}

// ── Meta (Facebook Pages and Instagram share one sign-in) ──
const META_SCOPES: Record<"Facebook" | "Instagram", string> = {
  Facebook: "pages_show_list,pages_manage_posts,pages_read_engagement,pages_read_user_content,pages_manage_engagement",
  Instagram: "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish,instagram_manage_comments",
};
function meta(kind: "Facebook" | "Instagram"): Pick<Adapter, "authorizeUrl" | "exchange"> {
  return {
    authorizeUrl: ({ state, redirectUri }) => `https://www.facebook.com/${process.env.META_GRAPH_VERSION || "v26.0"}/dialog/oauth?${qs({ client_id: creds(kind)[0], redirect_uri: redirectUri, state, response_type: "code", scope: META_SCOPES[kind] })}`,
    async exchange({ code, redirectUri }) {
      const [client_id, client_secret] = creds(kind);
      const short = (await call(`${GRAPH()}/oauth/access_token?${qs({ client_id, client_secret, redirect_uri: redirectUri, code })}`)).data;
      // Page tokens derived from a long-lived user token do not expire on a timer.
      const long = (await call(`${GRAPH()}/oauth/access_token?${qs({ grant_type: "fb_exchange_token", client_id, client_secret, fb_exchange_token: short.access_token })}`)).data;
      const pages = (await call(`${GRAPH()}/me/accounts?fields=id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}&limit=100`, { token: long.access_token })).data.data as Json[];
      const scopes = META_SCOPES[kind].split(",");
      return kind === "Facebook"
        ? pages.map((p) => ({ accessToken: p.access_token, scopes, externalId: p.id, handle: p.name, displayName: p.name, avatarUrl: p.picture?.data?.url }))
        : pages.filter((p) => p.instagram_business_account).map(({ instagram_business_account: ig, ...p }) => ({ accessToken: p.access_token, scopes, externalId: ig.id, handle: ig.username, displayName: ig.name, avatarUrl: ig.profile_picture_url, meta: { pageId: p.id } }));
    },
  };
}

const facebook: Adapter = {
  ...meta("Facebook"),
  async publish(a, p) {
    const { data } = p.video
      ? await call(`${GRAPH()}/${seg(a.externalId)}/videos`, { token: a.accessToken, commits: true, json: { file_url: p.mediaUrl, description: p.text } })
      : p.mediaUrl
      ? await call(`${GRAPH()}/${seg(a.externalId)}/photos`, { token: a.accessToken, commits: true, json: { url: p.mediaUrl, caption: p.text } })
      : await call(`${GRAPH()}/${seg(a.externalId)}/feed`, { token: a.accessToken, commits: true, json: { message: p.text, ...(p.linkUrl && { link: p.linkUrl }) } });
    const id = data.post_id ?? data.id;
    return { externalId: id, url: `https://www.facebook.com/${id}` };
  },
  metrics: async (a) => ({ followers: (await call(`${GRAPH()}/${seg(a.externalId)}?fields=followers_count`, { token: a.accessToken })).data.followers_count }),
  async postStats(a, id) {
    const { data } = await call(`${GRAPH()}/${seg(id)}?fields=shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)`, { token: a.accessToken });
    return { likes: data.reactions?.summary?.total_count, comments: data.comments?.summary?.total_count, shares: data.shares?.count ?? 0 };
  },
  async comments(a) {
    const { data } = await call(`${GRAPH()}/${seg(a.externalId)}/feed?fields=message,comments.limit(50){id,from,message,created_time}&limit=25`, { token: a.accessToken });
    return (data.data as Json[]).flatMap((post) => ((post.comments?.data ?? []) as Json[]).map((c) => ({ threadId: c.id, externalId: c.id, author: c.from?.name ?? "Facebook user", body: c.message ?? "", sentAt: new Date(c.created_time), subject: post.message?.slice(0, 120), own: c.from?.id === a.externalId })));
  },
  reply: async (a, thread, text) => ({ externalId: (await call(`${GRAPH()}/${seg(thread)}/comments`, { token: a.accessToken, commits: true, json: { message: text } })).data.id }),
};

const instagram: Adapter = {
  ...meta("Instagram"),
  async publish(a, p) {
    const container = (await call(`${GRAPH()}/${seg(a.externalId)}/media`, { token: a.accessToken, json: { ...(p.video ? { media_type: "REELS", video_url: p.mediaUrl } : { image_url: p.mediaUrl }), caption: p.text } })).data.id;
    await untilReady(`${GRAPH()}/${seg(container)}`, "status_code", a.accessToken, "Instagram", p.video);
    const { data } = await call(`${GRAPH()}/${seg(a.externalId)}/media_publish`, { token: a.accessToken, commits: true, json: { creation_id: container } });
    // The post is live already; failing to read its link must not look like a failed publish.
    const link = await call(`${GRAPH()}/${seg(data.id)}?fields=permalink`, { token: a.accessToken }).catch(() => null);
    return { externalId: data.id, url: link?.data.permalink };
  },
  metrics: async (a) => ({ followers: (await call(`${GRAPH()}/${seg(a.externalId)}?fields=followers_count`, { token: a.accessToken })).data.followers_count }),
  async postStats(a, id) {
    const { data } = await call(`${GRAPH()}/${seg(id)}?fields=like_count,comments_count`, { token: a.accessToken });
    return { likes: data.like_count, comments: data.comments_count };
  },
  async comments(a) {
    const { data } = await call(`${GRAPH()}/${seg(a.externalId)}/media?fields=caption,comments.limit(50){id,username,text,timestamp}&limit=25`, { token: a.accessToken });
    return (data.data as Json[]).flatMap((m) => ((m.comments?.data ?? []) as Json[]).map((c) => ({ threadId: c.id, externalId: c.id, author: c.username ?? "Instagram user", body: c.text ?? "", sentAt: new Date(c.timestamp), subject: m.caption?.slice(0, 120), own: c.username === a.handle })));
  },
  reply: async (a, thread, text) => ({ externalId: (await call(`${GRAPH()}/${seg(thread)}/replies`, { token: a.accessToken, commits: true, json: { message: text } })).data.id }),
};

/** LinkedIn's "little text" format treats these as markup. */
const escapeLinkedIn = (t: string) => t.replace(/[\\|{}@[\]()<>*_~]/g, "\\$&");
const linkedin: Adapter = {
  authorizeUrl: ({ state, redirectUri }) => `https://www.linkedin.com/oauth/v2/authorization?${qs({ response_type: "code", client_id: creds("LinkedIn")[0], redirect_uri: redirectUri, state, scope: "openid profile w_member_social" })}`,
  async exchange({ code, redirectUri }) {
    const [client_id, client_secret] = creds("LinkedIn");
    const t = oauthTokens((await call("https://www.linkedin.com/oauth/v2/accessToken", { form: { grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id, client_secret } })).data);
    const me = (await call("https://api.linkedin.com/v2/userinfo", { token: t.accessToken })).data;
    return [{ ...t, externalId: me.sub, handle: me.name, displayName: me.name, avatarUrl: me.picture }];
  },
  async publish(a, p) {
    const { headers } = await call("https://api.linkedin.com/rest/posts", {
      token: a.accessToken, commits: true, headers: { "LinkedIn-Version": LINKEDIN_VERSION(), "X-Restli-Protocol-Version": "2.0.0" },
      json: { author: `urn:li:person:${a.externalId}`, commentary: escapeLinkedIn(p.text), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false },
    });
    const id = headers.get("x-restli-id") ?? "unknown";
    return { externalId: id, url: id === "unknown" ? undefined : `https://www.linkedin.com/feed/update/${id}` };
  },
};

const x: Adapter = {
  pkce: true,
  authorizeUrl: ({ state, redirectUri, challenge }) => `https://x.com/i/oauth2/authorize?${qs({ response_type: "code", client_id: creds("X")[0], redirect_uri: redirectUri, state, scope: "tweet.read tweet.write users.read offline.access", code_challenge: challenge, code_challenge_method: "S256" })}`,
  async exchange({ code, redirectUri, verifier }) {
    const t = oauthTokens((await call(`${X}/oauth2/token`, { headers: { Authorization: basic("X") }, form: { grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier } })).data);
    const me = (await call(`${X}/users/me?user.fields=profile_image_url`, { token: t.accessToken })).data.data;
    return [{ ...t, externalId: me.id, handle: me.username, displayName: me.name, avatarUrl: me.profile_image_url }];
  },
  refresh: async (refresh_token) => oauthTokens((await call(`${X}/oauth2/token`, { headers: { Authorization: basic("X") }, form: { grant_type: "refresh_token", refresh_token } })).data),
  async publish(a, p) {
    const { data } = await call(`${X}/tweets`, { token: a.accessToken, commits: true, json: { text: p.text } });
    return { externalId: data.data.id, url: `https://x.com/${a.handle}/status/${data.data.id}` };
  },
  metrics: async (a) => ({ followers: (await call(`${X}/users/me?user.fields=public_metrics`, { token: a.accessToken })).data.data.public_metrics?.followers_count }),
  async postStats(a, id) {
    const m = (await call(`${X}/tweets/${seg(id)}?tweet.fields=public_metrics`, { token: a.accessToken })).data.data?.public_metrics ?? {};
    return { impressions: m.impression_count, likes: m.like_count, comments: m.reply_count, shares: m.retweet_count };
  },
};

const threads: Adapter = {
  authorizeUrl: ({ state, redirectUri }) => `https://threads.net/oauth/authorize?${qs({ client_id: creds("Threads")[0], redirect_uri: redirectUri, state, response_type: "code", scope: "threads_basic,threads_content_publish,threads_manage_insights" })}`,
  async exchange({ code, redirectUri }) {
    const [client_id, client_secret] = creds("Threads");
    const short = (await call(`${THREADS}/oauth/access_token`, { form: { client_id, client_secret, code, grant_type: "authorization_code", redirect_uri: redirectUri } })).data;
    const t = oauthTokens((await call(`${THREADS}/access_token?${qs({ grant_type: "th_exchange_token", client_secret, access_token: short.access_token })}`)).data);
    const me = (await call(`${THREADS}/v1.0/me?fields=id,username,name,threads_profile_picture_url`, { token: t.accessToken })).data;
    // Threads refreshes the long-lived access token itself.
    return [{ ...t, refreshToken: t.accessToken, externalId: me.id, handle: me.username, displayName: me.name, avatarUrl: me.threads_profile_picture_url }];
  },
  async refresh(token) {
    const t = oauthTokens((await call(`${THREADS}/refresh_access_token?${qs({ grant_type: "th_refresh_token", access_token: token })}`)).data);
    return { ...t, refreshToken: t.accessToken };
  },
  async publish(a, p) {
    const container = (await call(`${THREADS}/v1.0/me/threads`, { token: a.accessToken, form: { media_type: p.video ? "VIDEO" : p.mediaUrl ? "IMAGE" : "TEXT", text: p.text, ...(p.mediaUrl && { [p.video ? "video_url" : "image_url"]: p.mediaUrl }) } })).data.id;
    if (p.video) await untilReady(`${THREADS}/v1.0/${seg(container)}`, "status", a.accessToken, "Threads", true);
    const { data } = await call(`${THREADS}/v1.0/me/threads_publish`, { token: a.accessToken, commits: true, form: { creation_id: container } });
    const link = await call(`${THREADS}/v1.0/${seg(data.id)}?fields=permalink`, { token: a.accessToken }).catch(() => null);
    return { externalId: data.id, url: link?.data.permalink };
  },
  metrics: async (a) => ({ followers: (await call(`${THREADS}/v1.0/me/threads_insights?metric=followers_count`, { token: a.accessToken })).data.data?.[0]?.total_value?.value }),
};

const reddit: Adapter = {
  authorizeUrl: ({ state, redirectUri }) => `https://www.reddit.com/api/v1/authorize?${qs({ client_id: creds("Reddit")[0], response_type: "code", state, redirect_uri: redirectUri, duration: "permanent", scope: "identity submit" })}`,
  async exchange({ code, redirectUri }) {
    const t = oauthTokens((await call("https://www.reddit.com/api/v1/access_token", { headers: { Authorization: basic("Reddit"), "User-Agent": USER_AGENT }, form: { grant_type: "authorization_code", code, redirect_uri: redirectUri } })).data);
    const me = (await call("https://oauth.reddit.com/api/v1/me", { token: t.accessToken, headers: { "User-Agent": USER_AGENT } })).data;
    return [{ ...t, externalId: me.id, handle: me.name, displayName: me.name, avatarUrl: me.icon_img?.split("?")[0] }];
  },
  refresh: async (refresh_token) => ({ refreshToken: refresh_token, ...oauthTokens((await call("https://www.reddit.com/api/v1/access_token", { headers: { Authorization: basic("Reddit"), "User-Agent": USER_AGENT }, form: { grant_type: "refresh_token", refresh_token } })).data) }),
  async publish(a, p) {
    const { data } = await call("https://oauth.reddit.com/api/submit", { token: a.accessToken, commits: true, headers: { "User-Agent": USER_AGENT }, form: { api_type: "json", kind: "self", sr: `u_${a.handle}`, title: p.title ?? p.text.slice(0, 100), text: p.text } });
    if (data.json?.errors?.length) throw new PermanentError(String(data.json.errors[0][1] ?? "Reddit rejected the post"));
    return { externalId: data.json.data.name, url: data.json.data.url };
  },
};

const youtube: Adapter = {
  authorizeUrl: ({ state, redirectUri }) => `https://accounts.google.com/o/oauth2/v2/auth?${qs({ client_id: creds("YouTube")[0], redirect_uri: redirectUri, response_type: "code", state, access_type: "offline", prompt: "consent", scope: "https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/yt-analytics.readonly" })}`,
  async exchange({ code, redirectUri }) {
    const [client_id, client_secret] = creds("YouTube");
    const t = oauthTokens((await call("https://oauth2.googleapis.com/token", { form: { code, client_id, client_secret, redirect_uri: redirectUri, grant_type: "authorization_code" } })).data);
    const { data } = await call("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { token: t.accessToken });
    return ((data.items ?? []) as Json[]).map((c) => ({ ...t, externalId: c.id, handle: c.snippet.customUrl ?? c.snippet.title, displayName: c.snippet.title, avatarUrl: c.snippet.thumbnails?.default?.url }));
  },
  async refresh(refresh_token) {
    const [client_id, client_secret] = creds("YouTube");
    return { refreshToken: refresh_token, ...oauthTokens((await call("https://oauth2.googleapis.com/token", { form: { client_id, client_secret, refresh_token, grant_type: "refresh_token" } })).data) };
  },
  async metrics(a) {
    const channel = (await call("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", { token: a.accessToken })).data.items?.[0];
    // Analytics lags; the most recent complete day is about three days back.
    const day = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
    const { data } = await call(`https://youtubeanalytics.googleapis.com/v2/reports?${qs({ ids: "channel==MINE", startDate: day, endDate: day, metrics: "views,likes,comments,shares,estimatedMinutesWatched" })}`, { token: a.accessToken });
    const [views, likes, comments, shares, minutes] = (data.rows?.[0] ?? []) as number[];
    return { followers: channel ? Number(channel.statistics.subscriberCount) : undefined, impressions: views, engagements: views === undefined ? undefined : likes + comments + shares, watchMinutes: minutes };
  },
  async comments(a) {
    const { data } = await call(`https://www.googleapis.com/youtube/v3/commentThreads?${qs({ part: "snippet", allThreadsRelatedToChannelId: a.externalId, maxResults: "50", order: "time", textFormat: "plainText" })}`, { token: a.accessToken });
    return ((data.items ?? []) as Json[]).map((t) => {
      const c = t.snippet.topLevelComment;
      return { threadId: t.id, externalId: c.id, author: c.snippet.authorDisplayName, body: c.snippet.textDisplay, sentAt: new Date(c.snippet.publishedAt), own: c.snippet.authorChannelId?.value === a.externalId };
    });
  },
  reply: async (a, parentId, textOriginal) => ({ externalId: (await call("https://www.googleapis.com/youtube/v3/comments?part=snippet", { token: a.accessToken, commits: true, json: { snippet: { parentId, textOriginal } } })).data.id }),
};

const tiktok: Adapter = {
  authorizeUrl: ({ state, redirectUri }) => `https://www.tiktok.com/v2/auth/authorize/?${qs({ client_key: creds("TikTok")[0], redirect_uri: redirectUri, state, response_type: "code", scope: "user.info.basic,user.info.profile,user.info.stats" })}`,
  async exchange({ code, redirectUri }) {
    const [client_key, client_secret] = creds("TikTok");
    const t = oauthTokens((await call("https://open.tiktokapis.com/v2/oauth/token/", { form: { client_key, client_secret, code, grant_type: "authorization_code", redirect_uri: redirectUri } })).data);
    const { user } = (await call("https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,display_name,avatar_url", { token: t.accessToken })).data.data;
    return [{ ...t, externalId: user.open_id, handle: user.username ?? user.display_name, displayName: user.display_name, avatarUrl: user.avatar_url }];
  },
  async refresh(refresh_token) {
    const [client_key, client_secret] = creds("TikTok");
    return oauthTokens((await call("https://open.tiktokapis.com/v2/oauth/token/", { form: { client_key, client_secret, refresh_token, grant_type: "refresh_token" } })).data);
  },
  metrics: async (a) => ({ followers: (await call("https://open.tiktokapis.com/v2/user/info/?fields=follower_count", { token: a.accessToken })).data.data?.user?.follower_count }),
};

export const ADAPTERS: Record<Platform, Adapter> = { Instagram: instagram, TikTok: tiktok, Facebook: facebook, LinkedIn: linkedin, YouTube: youtube, X: x, Reddit: reddit, Threads: threads };

/** Public channel statistics through the official Data API. */
export const publicStatsAvailable = (platform: string) => platform === "YouTube" && Boolean(process.env.YOUTUBE_API_KEY);
export async function youtubePublicStats(handle: string) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new PermanentError("YouTube public data is not configured on this server");
  const api = "https://www.googleapis.com/youtube/v3";
  const lookup: Record<string, string> = /^UC[\w-]{22}$/.test(handle) ? { id: handle } : { forHandle: handle.replace(/^@/, "") };
  const channel = (await call(`${api}/channels?${qs({ part: "statistics,contentDetails", key, ...lookup })}`)).data.items?.[0];
  if (!channel) throw new PermanentError("No YouTube channel has that handle");
  const uploads = (await call(`${api}/playlistItems?${qs({ part: "contentDetails", playlistId: channel.contentDetails.relatedPlaylists.uploads, maxResults: "20", key })}`)).data.items as Json[];
  const videos = uploads.length ? ((await call(`${api}/videos?${qs({ part: "snippet,statistics", id: uploads.map((v) => v.contentDetails.videoId).join(","), key })}`)).data.items as Json[]) : [];
  return {
    followers: channel.statistics.hiddenSubscriberCount ? undefined : Number(channel.statistics.subscriberCount), posts: Number(channel.statistics.videoCount), views: Number(channel.statistics.viewCount),
    topContent: videos.map((v) => ({ title: v.snippet.title, url: `https://www.youtube.com/watch?v=${v.id}`, publishedAt: v.snippet.publishedAt, views: Number(v.statistics.viewCount ?? 0), engagements: Number(v.statistics.likeCount ?? 0) + Number(v.statistics.commentCount ?? 0) })).sort((p, q) => q.views - p.views),
  };
}
