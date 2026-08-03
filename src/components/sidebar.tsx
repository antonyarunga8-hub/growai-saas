"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { LayoutDashboard, Sparkles, Lightbulb, Link2, BarChart3, Settings, LogOut, Zap, TrendingUp, Calendar, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/captions", label: "Captions", icon: Sparkles },
  { href: "/dashboard/ideas", label: "Ideas", icon: Lightbulb },
  { href: "/dashboard/growth", label: "Growth Strategy", icon: TrendingUp },
  { href: "/dashboard/scheduler", label: "Scheduler", icon: Calendar },
  { href: "/dashboard/replies", label: "Reply Templates", icon: MessageSquare },
  { href: "/dashboard/bio", label: "Bio Page", icon: Link2 },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const plan = session?.user?.plan ?? "FREE";
  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-zinc-950 border-r border-zinc-800">
      <div className="flex items-center gap-2 px-6 py-5 border-b border-zinc-800">
        <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center"><Zap size={16} className="text-white" /></div>
        <span className="font-bold text-lg text-white">GrowAI</span>
        {plan !== "FREE" && <Badge variant={plan === "PRO" ? "pro" : "agency"} className="ml-auto text-xs">{plan}</Badge>}
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} className={cn("flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors", active ? "bg-violet-600/20 text-violet-300" : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800")}>
              <Icon size={18} />{label}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-4 border-t border-zinc-800">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
          {session?.user?.image ? (
            <Image src={session.user.image} alt="avatar" width={32} height={32} className="rounded-full" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center text-sm font-bold text-white">{session?.user?.name?.[0] ?? "U"}</div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-zinc-100 truncate">{session?.user?.name ?? "User"}</p>
            <p className="text-xs text-zinc-500 truncate">{session?.user?.email}</p>
          </div>
          <button onClick={() => signOut({ callbackUrl: "/" })} className="text-zinc-500 hover:text-zinc-300 transition-colors" title="Sign out"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>
  );
}
