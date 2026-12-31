import { Suspense } from "react";
import { VerifyEmail } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";

export const metadata = { title: "Confirm your email", robots: { index: false } };
export default function Page() { return <AuthShell><Suspense><VerifyEmail /></Suspense></AuthShell>; }
