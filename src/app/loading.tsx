export default function Loading() {
  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center">
      <div className="relative flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-violet-600/20 border-t-violet-500 animate-spin" />
        <div className="absolute w-6 h-6 rounded-full bg-violet-600/30 blur-sm" />
      </div>
      <p className="mt-4 text-xs font-medium tracking-wide uppercase text-zinc-500 animate-pulse">
        Loading GrowAI...
      </p>
    </div>
  );
}
