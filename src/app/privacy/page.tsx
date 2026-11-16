import Link from "next/link";
import { Zap, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy – GrowAI",
  description: "Privacy Policy and Data Protection Notice for GrowAI.",
};

export default function PrivacyPage() {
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
        <h1 className="text-4xl font-bold text-white mb-2">Privacy Policy</h1>
        <p className="text-sm text-zinc-400 mb-8">Effective Date: January 1, 2026</p>

        <div className="space-y-8 text-zinc-300 leading-relaxed text-sm md:text-base">
          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">1. Introduction</h2>
            <p>
              GrowAI (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is committed to protecting your privacy. This Privacy Policy
              explains how we collect, use, disclose, and safeguard your information when you visit our website,
              mobile application, or use our creator growth platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">2. Information We Collect</h2>
            <p>We may collect information about you in a variety of ways:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-zinc-400">
              <li>
                <strong className="text-zinc-200">Account Information:</strong> When you sign in via Google OAuth,
                we receive your name, email address, and profile picture.
              </li>
              <li>
                <strong className="text-zinc-200">Content and Input Data:</strong> Prompts, niches, topics, captions,
                scheduled post details, reply templates, and link-in-bio URLs you submit to our tools.
              </li>
              <li>
                <strong className="text-zinc-200">Payment Information:</strong> Subscriptions are processed via Stripe.
                We do not store your credit card details on our servers; billing data is securely retained by Stripe.
              </li>
              <li>
                <strong className="text-zinc-200">Usage Data:</strong> Device information, browser type, IP address,
                and feature usage metrics to optimize platform reliability.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">3. How We Use Your Information</h2>
            <p>We use the collected information to:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-zinc-400">
              <li>Provide, maintain, and enhance our AI social media and creator monetization features.</li>
              <li>Process transactions, subscriptions, and customer service requests.</li>
              <li>Send technical alerts, updates, security notifications, and billing confirmations.</li>
              <li>Enforce plan quotas, terms of service, and prevent fraudulent usage.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">4. Third-Party Service Providers</h2>
            <p>
              We share data with trusted third-party providers solely to facilitate our services:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-zinc-400">
              <li>
                <strong className="text-zinc-200">OpenAI:</strong> Processes generation prompts. Your prompts are not used
                by OpenAI to train general foundation models under API terms.
              </li>
              <li>
                <strong className="text-zinc-200">Stripe:</strong> Processes recurring payments and manages customer portals.
              </li>
              <li>
                <strong className="text-zinc-200">Supabase / PostgreSQL:</strong> Securely hosts user data, generated content, and bio pages.
              </li>
              <li>
                <strong className="text-zinc-200">Google Cloud & Firebase:</strong> Provides secure authentication and cloud hosting infrastructure.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">5. Data Retention & Security</h2>
            <p>
              We implement industry-standard encryption (TLS/HTTPS) and database access controls to safeguard your
              personal data. We retain your information for as long as your account remains active or as needed to provide
              you with services. You can request deletion of your account and associated data at any time.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">6. Your Rights (GDPR & CCPA)</h2>
            <p>
              Depending on your location, you may have the right to access, correct, port, or request deletion of your
              personal information. To exercise any of these rights, please contact our support team.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold text-white">7. Contact Us</h2>
            <p>
              For privacy-related questions or data deletion requests, contact us at{" "}
              <a href="mailto:privacy@growai.app" className="text-violet-400 hover:underline">
                privacy@growai.app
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
