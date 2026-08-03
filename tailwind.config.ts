import type { Config } from "tailwindcss";
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: { extend: {} },
  safelist: [
    "bg-violet-600/20","text-violet-400",
    "bg-amber-600/20","text-amber-400",
    "bg-emerald-600/20","text-emerald-400",
    "bg-blue-600/20","text-blue-400",
    "bg-rose-600/20","text-rose-400",
    "bg-cyan-600/20","text-cyan-400",
    "bg-pink-600/20","text-pink-400",
  ],
  plugins: [],
};
export default config;
