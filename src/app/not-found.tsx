import Link from "next/link";
import { Logo } from "@/components/logo";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-5"><Link href="/" className="mb-8 w-fit rounded-md"><Logo /></Link><h1 className="text-3xl font-semibold text-zinc-50">We could not find that page</h1><p className="mt-3 text-zinc-400">It may have moved, or it may not be published.</p><p className="mt-6 flex gap-5"><Link href="/dashboard" className="text-violet-400 hover:underline">Go to your dashboard</Link><Link href="/" className="text-violet-400 hover:underline">Home</Link></p></main>;
}
