import Link from "next/link";
import { Zap, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service – GrowAI",
  description: "Terms of Service and User Agreement for GrowAI.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-800 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Zap size={16} className="text-white" />
            </div>
            <span className="font-bold text-lg text-white">GrowAI</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-4xl font-bold text-white mb-2">Terms of Service</h1>
        <p className="text-sm text-zinc-400 mb-8">Effective Date: January 1, 2026</p>

        <div className="space-y-8 text-zinc-300 leading-relaxed text-sm md:text-base">
          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">1. Acceptance of Terms</h2>
            <p>
              By accessing or using GrowAI (&quot;the Service&quot;), provided at growai-saas-app.web.app or associated
              applications, you agree to be bound by these Terms of Service. If you do not agree to these terms,
              please do not access or use our services.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">2. Description of Services</h2>
            <p>
              GrowAI provides artificial intelligence-powered social media creation and monetization tools, including:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-zinc-400">
              <li>AI Caption Generator with custom hooks, tones, and hashtags</li>
              <li>Content Ideas and Viral Inspiration Generator</li>
              <li>AI Growth Strategy Engine and weekly execution plans</li>
              <li>Multi-platform Social Content Scheduler</li>
              <li>AI Reply and Engagement Templates</li>
              <li>Link-in-Bio public monetization pages hosted at /u/[username]</li>
              <li>Creator analytics and performance tracking</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">3. User Accounts and Authentication</h2>
            <p>
              You may register for an account using supported authentication providers such as Google OAuth.
              You are responsible for maintaining the confidentiality of your account credentials and for all activities
              that occur under your account. You agree to notify us immediately of any unauthorized use.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">4. Subscriptions and Payments</h2>
            <p>
              GrowAI offers free and paid subscription plans (&quot;Pro&quot; and &quot;Agency&quot;). Paid plans are billed on a recurring
              monthly or annual basis through our payment processor, Stripe. You may cancel your subscription at any time
              through your account billing portal; your access will continue until the end of the current billing cycle.
              All fees are non-refundable except where required by applicable law.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">5. Acceptable Use and Platform Safety</h2>
            <p>
              You agree to use GrowAI in compliance with all applicable laws and social media platform rules
              (Instagram, TikTok, YouTube, LinkedIn, X, Facebook). You expressly agree NOT to:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-zinc-400">
              <li>Use the Service to generate hate speech, harassment, spam, malware, or deceptive content.</li>
              <li>Engage in malicious automated botting or artificial manipulation in violation of platform rules.</li>
              <li>Infringe upon the intellectual property or privacy rights of any third party.</li>
              <li>Attempt to reverse-engineer, exploit, or disrupt the Service infrastructure.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">6. AI-Generated Content and Intellectual Property</h2>
            <p>
              As between you and GrowAI, you retain ownership of the content you input and the final content you publish.
              AI outputs are generated via OpenAI models. You acknowledge that AI-generated content should be reviewed
              before public dissemination and that GrowAI does not guarantee the viral performance, accuracy, or suitability
              of generated material for any specific audience.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">7. Limitation of Liability</h2>
            <p>
              To the fullest extent permitted by law, GrowAI and its operators shall not be liable for any indirect,
              incidental, special, consequential, or punitive damages, or any loss of profits, data, or audience engagement
              arising out of or related to your use of the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">8. Changes to Terms</h2>
            <p>
              We reserve the right to modify these Terms of Service at any time. We will provide notice of significant
              changes by updating the effective date on this page. Your continued use of the Service after changes are
              posted constitutes acceptance of the updated terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">9. Contact Us</h2>
            <p>
              If you have any questions about these Terms, please contact us at{" "}
              <a href="mailto:support@growai.app" className="text-violet-400 hover:underline">
                support@growai.app
              </a>.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-zinc-800 px-6 py-8 text-center text-zinc-500 text-sm mt-16">
        <p>&copy; 2026 GrowAI. All rights reserved.</p>
      </footer>
    </div>
  );
}
