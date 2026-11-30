import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      colors: {
        "bg-main": "var(--bg-main)",
        "bg-secondary": "var(--bg-secondary)",
        "bg-hover": "var(--bg-hover)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "border-default": "var(--border-color)",
        "action-primary": "var(--action-primary)",
        "action-primary-fg": "var(--action-primary-fg)",
        "user-bubble": "var(--user-bubble)",
        "composer-bg": "var(--composer-bg)",
      },
      boxShadow: {
        composer: "0 2px 12px -2px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04)",
        "composer-dark": "0 4px 16px -2px rgba(0, 0, 0, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
