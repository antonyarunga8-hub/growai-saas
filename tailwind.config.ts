import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
/** The zinc scale and the light accent steps are variables, so every component follows the theme. */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        zinc: Object.fromEntries(steps.map((s) => [s, v(`z-${s}`)])),
        ...Object.fromEntries(["violet", "amber", "emerald", "red"].map((c) => [c, { 300: v(`${c}-300`), 400: v(`${c}-400`) }])),
      },
      fontFamily: { sans: ['"Figtree Variable"', "system-ui", "sans-serif"], display: ['"Bricolage Grotesque Variable"', '"Figtree Variable"', "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
