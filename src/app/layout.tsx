import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://growai-saas-app.web.app"),
  title: {
    default: "GrowAI – AI Social Media Growth & Monetization",
    template: "%s | GrowAI",
  },
  description:
    "AI-powered SaaS and mobile app for creators: generate viral captions, discover content ideas, schedule posts, plan growth strategies, and monetize audience traffic.",
  keywords: [
    "AI social media",
    "caption generator",
    "content ideas",
    "creator monetization",
    "link in bio",
    "growth strategy",
    "social scheduler",
    "creator economy",
  ],
  authors: [{ name: "Antony Arunga" }],
  creator: "Antony Arunga",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://growai-saas-app.web.app",
    title: "GrowAI – AI Social Media Growth & Monetization",
    description:
      "Generate viral captions, get content ideas, schedule posts, and monetize your audience with AI.",
    siteName: "GrowAI",
  },
  twitter: {
    card: "summary_large_image",
    title: "GrowAI – AI Social Media Growth & Monetization",
    description: "AI assistant and monetization platform built for modern creators.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 antialiased font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
