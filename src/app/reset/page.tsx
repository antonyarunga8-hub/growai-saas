import { Suspense } from "react";
import { ResetForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";

export const metadata = { title: "Choose a new password", robots: { index: false } };
export default function Page() { return <AuthShell><Suspense><ResetForm /></Suspense></AuthShell>; }
