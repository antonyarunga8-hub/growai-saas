import { Suspense } from "react";
import { ForgotForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";

export const metadata = { title: "Reset your password", robots: { index: false } };
export default function Page() { return <AuthShell><Suspense><ForgotForm /></Suspense></AuthShell>; }
