import type { Config } from "tailwindcss"

// Los colores apuntan a variables CSS definidas en styles/globals.css,
// así el modo claro/oscuro y el color de acento cambian sin recompilar.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        muted: token("surface-2"),
        line: token("border"),
        fg: token("text"),
        "fg-muted": token("text-muted"),
        "fg-subtle": token("text-subtle"),
        accent: token("accent"),
        "accent-fg": token("accent-fg"),
        success: token("success"),
        warning: token("warning"),
        danger: token("danger"),
        info: token("info"),
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(15 23 42 / 0.04), 0 1px 3px rgb(15 23 42 / 0.06)",
        pop: "0 12px 32px -8px rgb(15 23 42 / 0.25)",
      },
    },
  },
  plugins: [],
}

export default config
