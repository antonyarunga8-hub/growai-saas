import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";
import { googleConfigured } from "@/lib/auth";
export const metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthShell><Suspense><LoginForm google={googleConfigured()} /></Suspense></AuthShell>; }
