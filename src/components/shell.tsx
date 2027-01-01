"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Logo, LogoMark } from "./logo";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { stopBrowserAlerts } from "./browser-alerts";
import * as Dialog from "@radix-ui/react-dialog";
import { BarChart3, Bell, BookOpen, Building2, CalendarDays, Compass, FileText, FolderOpen, Handshake, Headphones, Home, Images, Inbox, LifeBuoy, Link2, LogOut, Megaphone, Menu, Moon, Share2, Shield, ShoppingBag, Sparkles, Sun, Swords, UserRound, UsersRound, CalendarRange, CircleHelp, Star, Users, Workflow, X, Settings, LayoutTemplate, ClipboardList, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, useApi } from "@/lib/client";
import { FeedbackProvider, useAction } from "./kit";
import { HelpButton, TourProvider } from "./tour";
import type { PlanId, PlanLimits } from "@/lib/plans";

export interface Me {
  user: { id: string; name: string | null; email: string | null; emailVerified: string | null; platformRole: string; timezone: string; onboardedAt: string | null; notificationPreferences: Record<string, { inApp?: boolean; email?: boolean; push?: boolean }>; hasPassword: boolean; mfa: boolean };
  notificationCategories: { key: string; emailDefault: boolean }[];
  workspace: { id: string; name: string; niche: string | null; goals: string | null; audience: string | null; brandVoice: string | null; platforms: string[]; timezone: string; currency: string; weeklyPosts: number; requireApproval: boolean; ownerId: string };
  role: string; plan: PlanId; limits: PlanLimits; permissions: Record<"review" | "read" | "write" | "approve" | "manage" | "owner", boolean>;
  workspaces: { id: string; name: string; role: string }[]; services: { ai: boolean; email: boolean; billing: boolean };
}
const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

type Item = [href: string, label: string, icon: typeof Home, client?: true];
const NAV: [string | null, Item[]][] = [
  [null, [["/dashboard", "Home", Home, true], ["/dashboard/calendar", "Calendar", CalendarDays, true], ["/dashboard/inbox", "Inbox", Inbox]]],
  ["Create", [["/dashboard/studio", "Studio", Sparkles], ["/dashboard/cms/content", "Content", FileText, true], ["/dashboard/media", "Media", Images], ["/dashboard/cms/templates", "Templates", LayoutTemplate], ["/dashboard/cms/knowledge", "Knowledge", BookOpen]]],
  ["Grow", [["/dashboard/plan", "90-day plan", CalendarRange], ["/dashboard/team", "AI marketing team", UsersRound], ["/dashboard/analytics", "Analytics", BarChart3], ["/dashboard/director", "Marketing director", Compass], ["/dashboard/competitors", "Competitors", Swords], ["/dashboard/reports", "Reports", ClipboardList, true], ["/dashboard/social", "Social accounts", Share2]]],
  ["Relationships", [["/dashboard/crm", "Overview", UserRound], ["/dashboard/crm/creator", "Audience", Users], ["/dashboard/crm/partnerships", "Partnerships", Handshake], ["/dashboard/crm/campaigns", "Campaigns", Megaphone], ["/dashboard/crm/community", "Community", Headphones], ["/dashboard/crm/sales", "Sales", ShoppingBag], ["/dashboard/crm/customers", "Customers", Users], ["/dashboard/crm/influencers", "Influencers", Star], ["/dashboard/crm/agency", "Agency", Building2]]],
  ["Earn & automate", [["/dashboard/bio", "Bio page", Link2], ["/dashboard/cms/campaign-pages", "Campaign pages", FolderOpen], ["/dashboard/automations", "Automations", Workflow]]],
  ["Help", [["/dashboard/help", "Guided tours", CircleHelp, true], ["/dashboard/academy", "Academy", Lightbulb, true], ["/dashboard/support", "Support", LifeBuoy, true]]],
];

function Navigation({ me, onNavigate }: { me: Me; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { busy, run } = useAction();
  const switchTo = (id: string) => run("ws", async () => { await api("workspaces", "PUT", { id }); window.location.assign("/dashboard"); });
  const link = ([href, label, Icon]: Item) => {
    const active = pathname === href || (!["/dashboard", "/dashboard/crm"].includes(href) && pathname.startsWith(`${href}/`));
    return <li key={href}><Link href={href} data-tour={`nav:${href}`} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active ? "bg-violet-600/15 font-medium text-violet-300" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100")}><Icon size={17} aria-hidden />{label}</Link></li>;
  };
  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-zinc-800 p-4">
        <Link href="/dashboard" onClick={onNavigate} className="block w-fit rounded-md px-1"><Logo /></Link>
        <select data-tour="workspace" aria-label="Workspace" value={me.workspace.id} disabled={busy === "ws"} onChange={(e) => (e.target.value === "new" ? router.push("/dashboard/settings/workspace") : switchTo(e.target.value))} className="w-full truncate rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100">
          {me.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}<option value="new">Manage workspaces…</option>
        </select>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto p-3">
        {NAV.map(([title, items]) => { const shown = items.filter((i) => me.permissions.read || i[3]); return shown.length > 0 && <div key={title ?? "top"}>{title && <p className="mb-1 px-3 text-xs font-medium text-zinc-500">{title}</p>}<ul className="space-y-0.5">{shown.map(link)}</ul></div>; })}
      </nav>
      <div className="space-y-0.5 border-t border-zinc-800 p-3"><ul>{me.user.platformRole !== "USER" && link(["/dashboard/admin", "Admin console", Shield])}{link(["/dashboard/settings", "Settings", Settings])}</ul>
        <div className="flex items-center gap-2 px-3 pt-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-zinc-200">{me.user.name ?? "Your account"}</p><p className="truncate text-xs text-zinc-500">{me.user.email}</p></div><button onClick={async () => { await stopBrowserAlerts(); await signOut({ callbackUrl: "/" }); }} aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><LogOut size={16} /></button></div>
      </div>
    </div>
  );
}
function ThemeButton() {
  const flip = () => { const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = next; try { localStorage.setItem("theme", next); } catch { /* private mode */ } };
  return <button onClick={flip} aria-label="Switch between light and dark" className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><Sun size={18} className="hidden dark:block" /><Moon size={18} className="dark:hidden" /></button>;
}
function BellLink() {
  const { data, reload } = useApi<{ unread: number }>("notifications?unread=true");
  useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && reload(), 60_000); return () => clearInterval(t); }, [reload]);
  const unread = data?.unread ?? 0;
  return <Link href="/dashboard/notifications" data-tour="bell" aria-label={unread ? `${unread} unread notifications` : "Notifications"} className="relative rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><Bell size={18} />{unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-violet-600 px-1 text-[10px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}</Link>;
}

export function Shell({ me, children }: { me: Me; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <MeContext.Provider value={me}><FeedbackProvider><TourProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <aside className="no-print fixed inset-y-0 left-0 hidden w-60 border-r border-zinc-800 bg-zinc-900 lg:block"><Navigation me={me} /></aside>
      <div className="lg:pl-60">
        <div className="no-print sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-zinc-800 bg-zinc-950 px-4 sm:px-6">
          <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger aria-label="Open menu" className="-ml-2 rounded-lg p-2 text-zinc-300 hover:bg-zinc-800 lg:hidden"><Menu size={20} /></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" /><Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 border-r border-zinc-800 bg-zinc-900"><Dialog.Title className="sr-only">Menu</Dialog.Title><Dialog.Close aria-label="Close menu" className="absolute right-3 top-3 rounded-md p-2 text-zinc-400"><X size={18} /></Dialog.Close><Navigation me={me} onNavigate={() => setOpen(false)} /></Dialog.Content></Dialog.Portal></Dialog.Root>
          <LogoMark className="mr-2 h-6 w-6 shrink-0 lg:hidden" /><span className="truncate font-medium text-zinc-200 lg:hidden">{me.workspace.name}</span><div className="flex-1" /><HelpButton /><ThemeButton /><BellLink />
        </div>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </TourProvider></FeedbackProvider></MeContext.Provider>
  );
}
/** Tells people why an area is empty for their role instead of showing a failed request. */
export function Requires({ permission, children }: { permission: keyof Me["permissions"]; children: ReactNode }) {
  return useMe().permissions[permission] ? children : <div className="rounded-xl border border-dashed border-zinc-700 px-6 py-12 text-center text-zinc-400">Your role in this workspace does not include this area. Ask an owner or admin if you need it.</div>;
}
