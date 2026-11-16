import Link from "next/link";
import { Zap, Home, LayoutDashboard } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center mb-6">
        <Zap className="h-8 w-8 text-violet-500" />
      </div>

      <span className="text-sm font-semibold text-violet-400 tracking-wider uppercase mb-2">
        Error 404
      </span>
      <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
        Page Not Found
      </h1>
      <p className="text-zinc-400 max-w-md mb-8 text-sm md:text-base leading-relaxed">
        The page you are looking for doesn&apos;t exist, has been removed, or has had its name changed.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Link
          href="/dashboard"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-medium px-5 py-2.5 rounded-lg transition-colors text-sm"
        >
          <LayoutDashboard size={16} /> Go to Dashboard
        </Link>
        <Link
          href="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-zinc-700 hover:border-zinc-500 text-zinc-300 font-medium px-5 py-2.5 rounded-lg transition-colors text-sm"
        >
          <Home size={16} /> Back to Home
        </Link>
      </div>
    </div>
  );
}
