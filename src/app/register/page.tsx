import { Suspense } from "react";
import { RegisterForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";
import { googleConfigured } from "@/lib/auth";
export const metadata = { title: "Create your account", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthShell><Suspense><RegisterForm google={googleConfigured()} /></Suspense></AuthShell>; }
