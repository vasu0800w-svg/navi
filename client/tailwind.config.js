/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#f5f7f8",
        mute: "#b7c1c7",
        charcoal: "#0c0e12",
        graphite: "#161b22",
        panel: "#1c232c",
        line: "#2c3540",
        teal: "#3ee0d2",
        deep: "#06211f",
        amber: "#e6c27a",
        rose: "#ffb4b0",
      },
      fontFamily: {
        sans: ["Atkinson Hyperlegible", "Segoe UI", "sans-serif"],
        display: ["Outfit", "Avenir Next", "sans-serif"],
      },
    },
  },
  plugins: [],
};
