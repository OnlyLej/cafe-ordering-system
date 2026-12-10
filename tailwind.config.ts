import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        coffee: { 50: "#fff8f0", 100: "#f3e4d3", 200: "#e3c8a9", 300: "#cda878", 500: "#a05a24", 700: "#713b20", 900: "#3b2015" }
      }
    }
  },
  plugins: []
} satisfies Config;