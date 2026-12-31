"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-5"><h1 className="text-3xl font-semibold text-zinc-50">Something went wrong</h1><p className="mt-3 text-zinc-400">Your work is saved up to your last change. Try again, and contact support if it keeps happening.</p>{error.digest && <p className="mt-2 text-sm text-zinc-500">Reference {error.digest}</p>}<div className="mt-6"><Button onClick={reset}>Try again</Button></div></main>;
}
