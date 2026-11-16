"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GrowAI Unhandled Application Error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-6">
        <AlertTriangle className="h-8 w-8 text-rose-500" />
      </div>

      <span className="text-sm font-semibold text-rose-400 tracking-wider uppercase mb-2">
        Application Error
      </span>
      <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
        Something went wrong
      </h1>
      <p className="text-zinc-400 max-w-md mb-8 text-sm md:text-base leading-relaxed">
        An unexpected error occurred while processing your request. Our team has been notified.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          onClick={() => reset()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-medium px-5 py-2.5 rounded-lg transition-colors text-sm"
        >
          <RotateCcw size={16} /> Try Again
        </button>
        <Link
          href="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-zinc-700 hover:border-zinc-500 text-zinc-300 font-medium px-5 py-2.5 rounded-lg transition-colors text-sm"
        >
          <Home size={16} /> Return to Home
        </Link>
      </div>
    </div>
  );
}
