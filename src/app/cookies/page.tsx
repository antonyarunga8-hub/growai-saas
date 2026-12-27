import { LegalPage } from "@/components/site";
export const metadata = { title: "Cookie notice", description: "The few cookies GrowAI needs to work." };
export default function Page() {
  return (
    <LegalPage title="Cookie notice" updated="27 December 2026">
      <p>GrowAI sets only cookies the service cannot work without. There are no advertising or cross-site tracking cookies, so we do not ask for cookie consent.</p>
      <h2>What is stored</h2>
      <ul><li><strong>Sign-in session</strong> (<code>next-auth.session-token</code>): keeps you signed in for up to 30 days.</li><li><strong>Sign-in protection</strong> (<code>next-auth.csrf-token</code>, <code>next-auth.callback-url</code>, and short-lived cookies while you sign in with Google): protect sign-in forms and return you to the right page.</li><li><strong>Active workspace</strong> (<code>growai_ws</code>): remembers which workspace you had open, for up to a year.</li><li><strong>Affiliate link</strong>: opening an affiliate link counts the click without setting a cookie.</li><li><strong>Theme</strong>: your light or dark choice, kept in your browser&apos;s local storage and never sent to us.</li></ul>
      <p>On a secure connection the names begin with <code>__Secure-</code> or <code>__Host-</code>.</p>
      <h2>Other sites</h2><p>Stripe&apos;s checkout and the social platforms you connect run on their own sites and set their own cookies under their own policies.</p>
      <h2>Your choices</h2><p>You can clear or block cookies in your browser. Without the session cookie you cannot stay signed in.</p>
    </LegalPage>
  );
}
