import Link from "next/link";
import { ContactUs, LegalPage } from "@/components/site";
export const metadata = { title: "Privacy notice", description: "What GrowAI collects, why, who receives it and your choices." };
export default function Page() {
  return (
    <LegalPage title="Privacy notice" updated="30 December 2026">
      <h2>Who this covers</h2><p>This notice explains how GrowAI uses personal data about people who have an account and people who visit public pages made with GrowAI. For contacts, leads and messages inside a workspace, the workspace owner decides how the data is used and we process it for them.</p>
      <h2>What we collect</h2>
      <ul><li><strong>Account:</strong> name, email, profile picture if you use Google, time zone, and a one-way hash of your password.</li><li><strong>Your work:</strong> posts, prompts, generated content, media, contacts, campaigns, notes and settings.</li><li><strong>Connected accounts:</strong> the account name, access tokens (encrypted) and the statistics and comments the platform lets us read.</li><li><strong>Payments:</strong> plan, status, amounts and invoice links. Card details go to Stripe and never reach us.</li><li><strong>Security records:</strong> sign-ins, permission changes and similar events.</li><li><strong>Public page visits:</strong> views and clicks counted with a code derived from the visitor&apos;s network address and browser that changes every day. We do not store the address itself. Forms store what the visitor types and whether they agreed to marketing.</li></ul>
      <h2>Why we use it</h2><p>To provide the service you asked for (contract), to keep it secure and working (legitimate interests), to meet legal and tax duties (legal obligation), and where you agree, for optional messages (consent). We do not sell personal data or use it for advertising.</p>
      <h2>Who receives it</h2>
      <ul><li><strong>OpenAI</strong> receives the prompts, brand details and performance figures needed for AI features you use.</li><li><strong>Stripe</strong> processes payments.</li><li><strong>Google</strong>, if you sign in with it.</li><li><strong>Social platforms</strong> you connect receive the posts and replies you send.</li><li><strong>Your browser&apos;s maker</strong> (Google, Mozilla, Microsoft or Apple) delivers alerts if you turn them on. Their content is encrypted.</li><li><strong>Hosting, database, file storage and email providers</strong> store or carry data for us.</li></ul>
      <p>Some of these are outside your country. Where the law requires it, transfers rely on recognised safeguards such as standard contractual clauses.</p>
      <h2>How long we keep it</h2><p>We keep your data while your account is open. Deleting your account removes it, and the workspaces you own, from the live service straight away; backups expire on their own schedule. Payment processors keep records as tax law requires. Security records may be kept without your identity.</p>
      <h2>Your rights</h2><p>You can download your data or delete your account yourself in Settings, under Your data. Depending on where you live, including under the GDPR and Kenya&apos;s Data Protection Act, 2019, you may also ask us to correct data, restrict or object to its use, and you may withdraw consent at any time. AI suggestions never make decisions with legal effect about you.</p><p>If you are unhappy with our answer you can complain to your data protection authority. In Kenya that is the Office of the Data Protection Commissioner.</p>
      <h2>Security</h2><p>Connections use HTTPS, access tokens for social accounts are encrypted, passwords are hashed, and each workspace&apos;s data is kept apart. No system is perfectly secure; we will tell you and the authorities about a breach when the law requires it.</p>
      <h2>Children</h2><p>GrowAI is not for people under 18, or under the age at which they can agree to a contract where they live.</p>
      <h2>Cookies</h2><p>We use only what is needed to run the service. See the <Link href="/cookies">cookie notice</Link>.</p>
      <h2>Contact</h2><ContactUs />
    </LegalPage>
  );
}
