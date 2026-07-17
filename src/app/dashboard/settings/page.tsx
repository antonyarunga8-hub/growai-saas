"use client";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { Settings, CreditCard, User, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";

export default function SettingsPage() {
  const { data: session } = useSession();
  const [portalLoading, setPortalLoading] = useState(false);
  const plan = session?.user?.plan ?? "FREE";

  const openPortal = async () => {
    setPortalLoading(true);
    const res = await fetch("/api/stripe/portal", { method: "POST" });
    const { url } = await res.json();
    if (url) window.location.href = url;
    setPortalLoading(false);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Settings size={24} />Settings</h1>
        <p className="text-zinc-400 mt-1">Manage your account and billing.</p>
      </div>

      <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><User size={18} />Account</h2>
        <div className="flex items-center gap-4">
          {session?.user?.image ? (
            <Image src={session.user.image} alt="avatar" width={56} height={56} className="rounded-full" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-violet-600 flex items-center justify-center text-xl font-bold text-white">
              {session?.user?.name?.[0] ?? "U"}
            </div>
          )}
          <div>
            <p className="font-semibold text-white">{session?.user?.name}</p>
            <p className="text-zinc-400 text-sm">{session?.user?.email}</p>
          </div>
        </div>
      </div>

      <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><CreditCard size={18} />Billing</h2>
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-white font-medium">Current Plan</p>
            <p className="text-zinc-400 text-sm mt-0.5">
              {plan === "FREE" ? "Free – limited usage" : plan === "PRO" ? "Pro – $19/month" : "Agency – $49/month"}
            </p>
          </div>
          <Badge variant={plan === "FREE" ? "secondary" : plan === "PRO" ? "pro" : "agency"}>{plan}</Badge>
        </div>
        {plan === "FREE" ? (
          <Link href="/pricing" className={buttonVariants({ className: "w-full" })}>Upgrade to Pro — $19/mo</Link>
        ) : (
          <Button variant="outline" className="w-full" onClick={openPortal} disabled={portalLoading}>
            {portalLoading ? <><RefreshCw size={14} className="animate-spin" />Loading...</> : "Manage Billing"}
          </Button>
        )}
      </div>
    </div>
  );
}
