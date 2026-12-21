import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        "background-elevated": "var(--background-elevated)",
        surface: "var(--surface)",
        "surface-solid": "var(--surface-solid)",
        "surface-warm": "var(--surface-warm)",
        peach: "var(--peach)",
        "peach-strong": "var(--peach-strong)",
        "peach-soft": "var(--peach-soft)",
        coral: "var(--coral)",
        "coral-dark": "var(--coral-dark)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        success: "var(--success)",
        warning: "var(--warning)",
        danger: "var(--danger)",
        info: "var(--info)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        xs: ["0.875rem", { lineHeight: "1.35rem" }],
        sm: ["0.9375rem", { lineHeight: "1.5rem" }],
        base: ["1.0625rem", { lineHeight: "1.65rem" }],
        lg: ["1.1875rem", { lineHeight: "1.75rem" }],
        xl: ["1.375rem", { lineHeight: "1.9rem" }],
        "2xl": ["1.75rem", { lineHeight: "2.2rem" }],
        "3xl": ["2.25rem", { lineHeight: "2.6rem" }],
        "4xl": ["2.75rem", { lineHeight: "3.1rem" }],
        "5xl": ["3.5rem", { lineHeight: "1.1" }],
        "6xl": ["4.25rem", { lineHeight: "1.05" }],
      },
      boxShadow: {
        glow: "0 0 50px rgba(255, 122, 89, 0.18)",
        "glow-strong": "0 0 90px rgba(255, 122, 89, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
