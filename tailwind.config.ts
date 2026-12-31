import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "var(--color-paper)",
          2: "var(--color-paper-2)",
          3: "var(--color-paper-3)",
        },
        surface: "var(--color-surface)",
        ink: {
          DEFAULT: "var(--color-ink)",
          2: "var(--color-ink-2)",
        },
        muted: "var(--color-muted)",
        rule: "var(--color-rule)",
        accent: {
          DEFAULT: "var(--color-accent)",
          deep: "var(--color-accent-deep)",
          soft: "var(--color-accent-soft)",
          ink: "var(--color-accent-ink)",
        },
        focus: "var(--color-focus)",
        urgent: {
          DEFAULT: "var(--color-urgent)",
          deep: "var(--color-urgent-deep)",
          soft: "var(--color-urgent-soft)",
          ink: "var(--color-urgent-ink)",
        },
        caution: {
          DEFAULT: "var(--color-caution)",
          soft: "var(--color-caution-soft)",
        },
        "ink-line": "var(--ink-line-on-dark)",
        "ink-surface": "var(--ink-surface-on-dark)",
        "ink-muted": "var(--ink-muted-on-dark)",
        scrim: "var(--scrim-ink)",
        p: {
          mon: "var(--p-mon)",
          tue: "var(--p-tue)",
          wed: "var(--p-wed)",
          thu: "var(--p-thu)",
          fri: "var(--p-fri)",
          sat: "var(--p-sat)",
          sun: "var(--p-sun)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-body)"],
        mono: ["var(--font-outlier)"],
      },
      fontSize: {
        display: ["var(--text-display)", { lineHeight: "1.02", letterSpacing: "-0.03em" }],
        "display-s": ["var(--text-display-s)", { lineHeight: "1.05", letterSpacing: "-0.025em" }],
        section: ["var(--text-section)", { lineHeight: "1.06", letterSpacing: "-0.025em" }],
        title: ["var(--text-title)", { lineHeight: "1.2", letterSpacing: "-0.015em" }],
        lead: ["var(--text-lead)", { lineHeight: "1.45" }],
      },
      borderRadius: {
        card: "var(--radius-card)",
        input: "var(--radius-input)",
        pill: "var(--radius-pill)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        lift: "var(--shadow-lift)",
      },
      zIndex: {
        raised: "10",
        dropdown: "100",
        sticky: "200",
        "sticky-nav": "300",
        modal: "400",
        toast: "500",
        tooltip: "600",
      },
    },
  },
  plugins: [],
};

export default config;
