import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";

const description = "Plan, write, schedule and measure your social content, look after the people it brings in, and turn attention into income.";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "GrowAI: run your creator business in one place", template: "%s | GrowAI" },
  description,
  applicationName: "GrowAI",
  appleWebApp: { title: "GrowAI", statusBarStyle: "default" },
  alternates: { canonical: "./" }, // each page names itself, without what follows a "?"
  openGraph: { type: "website", siteName: "GrowAI", title: "GrowAI", description },
  twitter: { card: "summary_large_image", title: "GrowAI", description },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f9f9fb" }, { media: "(prefers-color-scheme: dark)", color: "#0c0c0f" }] };

// Runs before first paint so the page never flashes the wrong theme.
const theme = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
