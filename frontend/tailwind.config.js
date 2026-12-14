/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
      colors: {
        bg: "var(--bg)",
        sidebar: "var(--sidebar)",
        surface: "var(--surface)",
        hover: "var(--hover)",
        border: "var(--border)",
        txt: "var(--text)",
        muted: "var(--muted)",
        accent: "var(--accent)",
      },
      borderRadius: {
        card: "12px",
        composer: "24px",
      },
    },
  },
  plugins: [],
};
