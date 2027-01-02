/** Transactional email through Resend's HTTP API. */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export interface Email { to: string; subject: string; body: string; action?: { label: string; url: string }; idempotencyKey?: string }

/** Returns false when no provider is configured, so callers can say so instead of claiming delivery. */
export async function sendEmail({ to, subject, body, action, idempotencyKey }: Email) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "development") console.info(`[email not configured] to=${to} subject="${subject}" ${action?.url ?? ""}`);
    return false;
  }
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;padding:24px;color:#18181b">
<img src="${appUrl("/icons/icon-192.png")}" width="40" height="40" alt="GrowAI" style="display:block;margin-bottom:20px">
<h2 style="margin:0 0 12px">${escape(subject)}</h2><p style="line-height:1.6;white-space:pre-line">${escape(body)}</p>${
    action ? `<p><a href="${escape(action.url)}" style="display:inline-block;background:#6d28d9;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escape(action.label)}</a></p>` : ""
  }<p style="color:#71717a;font-size:12px;margin-top:28px">GrowAI</p></div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html, text: `${body}${action ? `\n\n${action.label}: ${action.url}` : ""}` }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Email provider returned ${res.status}`);
  return true;
}
export const appUrl = (path = "") => `${(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}${path}`;
