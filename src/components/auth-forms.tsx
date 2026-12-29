"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { api } from "@/lib/client";
import { BusyButton, Field, Note } from "./kit";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

/** Only ever return to a path on this site. */
const safeNext = (v: string | null) => (v && /^\/(?![/\\])/.test(v) ? v : "/dashboard");
const ERRORS: Record<string, string> = { OAuthAccountNotLinked: "That email already has a GrowAI password. Sign in with it instead.", RegistrationPaused: "New registrations are paused. Please try again later.", AccessDenied: "This account cannot sign in. Contact support if you think that is a mistake." };
const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div className="mb-6"><h1 className="text-3xl font-semibold text-zinc-50">{children}</h1>{sub && <p className="mt-2 text-zinc-400">{sub}</p>}</div>;
const link = "font-medium text-violet-400 hover:underline";
function useSubmit() {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return { busy, error, submit: (work: (f: FormData) => Promise<unknown>) => async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError(""); try { await work(f); } catch (x) { setError((x as Error).message); } setBusy(false); } };
}
const Google = ({ next }: { next: string }) => <><Button type="button" variant="outline" className="w-full" onClick={() => signIn("google", { callbackUrl: next })}>Continue with Google</Button><p className="my-5 text-center text-sm text-zinc-500">or use your email</p></>;
const Password = ({ label = "Password", fresh }: { label?: string; fresh?: boolean }) => <Field label={label} help={fresh ? "At least 10 characters" : undefined}>{(id) => <Input id={id} name="password" type="password" required minLength={fresh ? 10 : undefined} maxLength={200} autoComplete={fresh ? "new-password" : "current-password"} />}</Field>;
const Email = () => <Field label="Email">{(id) => <Input id={id} name="email" type="email" required autoComplete="email" />}</Field>;
class NeedsCode extends Error {}
async function enter(email: string, password: string, next: string, code = "") {
  const r = await signIn("credentials", { email, password, code, redirect: false });
  if (r?.error === "mfa_required") throw new NeedsCode();
  if (r?.error === "mfa_invalid") throw new Error("That code is not correct. Codes change every 30 seconds and work once.");
  if (!r?.ok) throw new Error(r?.status === 401 ? "That email and password do not match, or there were too many attempts." : "We could not sign you in. Please try again.");
  window.location.assign(next);
}
export function LoginForm({ google }: { google: boolean }) {
  const q = useSearchParams(), next = safeNext(q.get("next") ?? q.get("callbackUrl"));
  const { busy, error, submit } = useSubmit(); const [held, setHeld] = useState<{ email: string; password: string } | null>(null);
  const failure = error || (q.get("error") && (ERRORS[q.get("error")!] ?? "Sign-in did not finish. Please try again."));
  if (held) return <><Title sub="Open your authenticator app and type the code for GrowAI. A recovery code works too.">Enter your code</Title>{error && <Note tone="error" className="mb-5">{error}</Note>}<form onSubmit={submit((f) => enter(held.email, held.password, next, String(f.get("code"))))} className="space-y-4"><Field label="Code">{(id) => <Input id={id} name="code" required autoFocus maxLength={40} autoComplete="one-time-code" />}</Field><BusyButton type="submit" className="w-full" busy={busy}>Sign in</BusyButton></form><p className="mt-6 text-sm"><button className={link} onClick={() => setHeld(null)}>Use a different account</button></p></>;
  return <><Title>Sign in</Title>{q.get("reset") && <Note tone="ok" className="mb-5">Your password was changed. Sign in with the new one.</Note>}{failure && <Note tone="error" className="mb-5">{failure}</Note>}{google && <Google next={next} />}
    <form onSubmit={submit(async (f) => { const email = String(f.get("email")), password = String(f.get("password")); await enter(email, password, next).catch((e) => { if (e instanceof NeedsCode) setHeld({ email, password }); else throw e; }); })} className="space-y-4"><Email /><Password /><BusyButton type="submit" className="w-full" busy={busy}>Sign in</BusyButton></form>
    <div className="mt-6 flex justify-between text-sm"><Link href="/forgot" className={link}>Forgot password</Link><Link href={`/register?next=${encodeURIComponent(next)}`} className={link}>Create account</Link></div></>;
}
export function RegisterForm({ google }: { google: boolean }) {
  const next = safeNext(useSearchParams().get("next")), target = next === "/dashboard" ? "/onboarding" : next;
  const { busy, error, submit } = useSubmit();
  return <><Title sub="Free to start. No card needed.">Create your account</Title>{error && <Note tone="error" className="mb-5">{error}</Note>}{google && <Google next={target} />}
    <form onSubmit={submit(async (f) => { const [name, email, password] = ["name", "email", "password"].map((k) => String(f.get(k))); await api("auth/register", "POST", { name, email, password, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); await enter(email, password, target).catch(() => { throw new Error("If this address is new, your account is ready to sign in. If you already had one, use that password or reset it."); }); })} className="space-y-4"><Field label="Name">{(id) => <Input id={id} name="name" required maxLength={100} autoComplete="name" />}</Field><Email /><Password fresh /><BusyButton type="submit" className="w-full" busy={busy}>Create account</BusyButton></form>
    <p className="mt-4 text-xs text-zinc-500">By creating an account you accept the <Link href="/terms" className={link}>terms</Link> and <Link href="/privacy" className={link}>privacy notice</Link>.</p><p className="mt-6 text-sm text-zinc-400">Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className={link}>Sign in</Link></p></>;
}
export function ForgotForm() {
  const { busy, error, submit } = useSubmit(); const [sent, setSent] = useState(false);
  return <><Title sub={sent ? undefined : "We will email you a link that works for one hour."}>Reset your password</Title>{error && <Note tone="error" className="mb-5">{error}</Note>}{sent ? <Note tone="ok">If that address has an account, a link is on its way. Check your spam folder too.</Note> : <form onSubmit={submit(async (f) => { await api("auth/forgot", "POST", { email: f.get("email") }); setSent(true); })} className="space-y-4"><Email /><BusyButton type="submit" className="w-full" busy={busy}>Send link</BusyButton></form>}<p className="mt-6 text-sm"><Link href="/login" className={link}>Back to sign in</Link></p></>;
}
export function ResetForm() {
  const token = useSearchParams().get("token") ?? ""; const { busy, error, submit } = useSubmit();
  return <><Title sub="Every device will be signed out.">Choose a new password</Title>{(error || !token) && <Note tone="error" className="mb-5">{error || "This link is incomplete. Open it again from the email."} <Link href="/forgot" className="underline">Get a new link</Link></Note>}<form onSubmit={submit(async (f) => { await api("auth/reset", "POST", { token, password: f.get("password") }); window.location.assign("/login?reset=1"); })} className="space-y-4"><Password label="New password" fresh /><BusyButton type="submit" className="w-full" busy={busy} disabled={!token}>Save password</BusyButton></form></>;
}
export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? ""; const [state, setState] = useState<{ ok?: boolean; error?: string }>({}); const sent = useRef(false);
  useEffect(() => { if (sent.current || !token) return; sent.current = true; api("auth/verify", "POST", { token }).then(() => setState({ ok: true }), (e: Error) => setState({ error: e.message })); }, [token]);
  return <><Title>Confirm your email</Title>{state.ok ? <Note tone="ok">Your email is confirmed.</Note> : state.error || !token ? <Note tone="error">{state.error ?? "This link is incomplete."}</Note> : <p role="status" className="text-zinc-400">Checking your link…</p>}<p className="mt-6 text-sm"><Link href="/dashboard" className={link}>Go to your dashboard</Link></p></>;
}
export function InviteForm({ email }: { email: string }) {
  const token = useSearchParams().get("token") ?? ""; const { busy, error, submit } = useSubmit();
  return <><Title sub={`You are signed in as ${email}.`}>Join the workspace</Title>{error && <Note tone="error" className="mb-5">{error}</Note>}<form onSubmit={submit(async () => { const r = await api("invitations/accept", "POST", { token }); await api("workspaces", "PUT", { id: r.workspaceId }); window.location.assign("/dashboard"); })}><BusyButton type="submit" className="w-full" busy={busy} disabled={!token}>Accept invitation</BusyButton></form><p className="mt-6 text-sm"><Button variant="link" className="px-0" onClick={() => import("next-auth/react").then((m) => m.signOut({ callbackUrl: `/login?next=${encodeURIComponent(`/invite?token=${token}`)}` }))}>Use a different account</Button></p></>;
}
