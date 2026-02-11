/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        base: {
          950: "#08080c",
          900: "#0e0e14",
          850: "#12121c",
          800: "#181824",
          700: "#22223a",
          600: "#2e2e4a",
          500: "#44446a",
        },
        neon: {
          orange: "#ff6b35",
          coral: "#ff4757",
          lime: "#a3e635",
          mint: "#34d399",
          blue: "#3b82f6",
          violet: "#8b5cf6",
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
