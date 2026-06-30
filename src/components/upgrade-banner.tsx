"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Zap } from "lucide-react";
export function UpgradeBanner() {
  const { data: session } = useSession();
  if (session?.user?.plan !== "FREE") return null;
  return (
    <div className="bg-violet-600/10 border border-violet-500/20 rounded-lg p-3 flex items-center gap-3">
      <Zap size={16} className="text-violet-400 shrink-0" />
      <p className="text-sm text-zinc-300 flex-1">You&apos;re on the Free plan.{" "}<Link href="/pricing" className="text-violet-400 hover:underline font-medium">Upgrade to Pro</Link>{" "}for unlimited access.</p>
    </div>
  );
}
