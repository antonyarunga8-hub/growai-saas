import Link from "next/link";
import { ContactUs, LegalPage } from "@/components/site";
export const metadata = { title: "Delete your account", description: "How to delete a GrowAI account and what is removed." };
export default function Page() {
  return (
    <LegalPage title="Delete your account" updated="29 December 2026">
      <h2>On the web</h2><p><Link href="/login?next=/dashboard/settings/privacy">Sign in and open Your data</Link>, then use &ldquo;Delete your account&rdquo;. You do not need the phone app.</p>
      <h2>In the phone app</h2><p>Open More, then Settings, and choose &ldquo;Delete account&rdquo;.</p>
      <h2>If you cannot sign in</h2><p><Link href="/forgot">Reset your password</Link> first. If that does not work, write to us from the address on the account.</p><ContactUs />
      <h2>What is deleted</h2><p>Your profile, and every workspace you own with its contacts, posts, files and connected accounts. An active subscription is cancelled. This happens at once and cannot be undone.</p>
      <h2>What stays</h2><p>Work you made in a workspace that somebody else owns stays with that workspace. Security records are kept without your identity, backups expire on their own schedule, and payment processors keep what tax law requires.</p>
    </LegalPage>
  );
}
