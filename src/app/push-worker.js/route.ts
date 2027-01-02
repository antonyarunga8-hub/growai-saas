/** Runs in the browser, also while GrowAI is closed. It only shows alerts; it stores and intercepts nothing. */
const worker = `
self.addEventListener("push", (event) => {
  let n = {};
  try { n = event.data.json(); } catch { /* shown as a plain alert */ }
  event.waitUntil(self.registration.showNotification(n.title || "GrowAI", { icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { href: n.href } }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = new URL(event.notification.data?.href || "/dashboard", self.location.origin);
  const url = wanted.origin === self.location.origin ? wanted.href : self.location.origin + "/dashboard";
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async (open) => {
    const tab = open[0];
    if (tab) { await tab.focus(); return tab.navigate(url).catch(() => self.clients.openWindow(url)); }
    return self.clients.openWindow(url);
  }));
});
`;
export const GET = () => new Response(worker, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" } });
