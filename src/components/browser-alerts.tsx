"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Note, Toggle, useAction } from "./kit";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const current = async () => (supported() ? (await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()) ?? null : null);
const same = (key: ArrayBuffer | null, wanted: string) => key !== null && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === wanted;

/** Ends alerts on this browser, so the next person to use it does not get them. Never blocks signing out. */
export async function stopBrowserAlerts() {
  try {
    const s = await current();
    if (!s) return;
    await api("me/push", "DELETE", { endpoint: s.endpoint }).catch(() => {});
    await s.unsubscribe();
  } catch { /* nothing to stop */ }
}
async function start() {
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Your browser is blocking alerts from GrowAI. Allow notifications for this site in the browser's settings, then try again.");
  const { publicKey } = await api<{ publicKey: string }>("me/push");
  await navigator.serviceWorker.register("/push-worker.js", { scope: "/" });
  const { pushManager } = await navigator.serviceWorker.ready;
  await (await pushManager.getSubscription())?.unsubscribe();
  await api("me/push", "POST", details(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })));
}
const details = (s: PushSubscription) => { const { endpoint, keys } = s.toJSON(); return { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } }; };

export function BrowserAlerts() {
  const { busy, run } = useAction();
  const [state, setState] = useState<"loading" | "unsupported" | "on" | "off">("loading");
  useEffect(() => {
    let left = false;
    (async () => {
      if (!supported()) return "unsupported" as const;
      const s = await current();
      if (!s || Notification.permission !== "granted") return "off" as const;
      const { publicKey } = await api<{ publicKey: string }>("me/push");
      if (!same(s.options.applicationServerKey, publicKey)) return "off" as const;
      await api("me/push", "POST", details(s)); // also renews it after a new password
      return "on" as const;
    })().catch(() => "off" as const).then((v) => { if (!left) setState(v); });
    return () => { left = true; };
  }, []);
  if (state === "loading") return null;
  if (state === "unsupported") return <Note className="mb-4">This browser cannot show alerts. On an iPhone or iPad, add GrowAI to the Home Screen first.</Note>;
  const change = async (on: boolean) => { if (await run("push", async () => { await (on ? start() : stopBrowserAlerts()); return true; }, on ? "Alerts are on in this browser" : "Alerts are off in this browser")) setState(on ? "on" : "off"); };
  return <div className="mb-4"><Toggle label="Alerts in this browser" help="Shown even when GrowAI is closed. They carry the title only, because others may see your screen. Signing out turns them off." checked={state === "on"} disabled={busy === "push"} onChange={change} /></div>;
}
