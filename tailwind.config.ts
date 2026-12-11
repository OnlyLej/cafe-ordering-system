// tailwind.config.ts
import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        coffee: { 50: "#fff8f0", 100: "#f3e4d3", 200: "#e3c8a9", 300: "#cda878", 400: "#bb8650", 500: "#a05a24", 600: "#8a4a1c", 700: "#713b20", 800: "#55291a", 900: "#3b2015", 950: "#1f0f09" },
        cream: "#fdf6ec",
        ember: { 400: "#ff9a4d", 500: "#f97316", 600: "#ea580c" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "'Plus Jakarta Sans'", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Fraunces", "Georgia", "serif"],
      },
      keyframes: {
        marquee: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        floaty: { "0%,100%": { transform: "translateY(0) rotate(0deg)" }, "50%": { transform: "translateY(-14px) rotate(6deg)" } },
        steam: { "0%": { transform: "translateY(8px) scaleX(1)", opacity: "0" }, "30%": { opacity: ".8" }, "100%": { transform: "translateY(-34px) scaleX(1.5)", opacity: "0" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        eq: { "0%,100%": { transform: "scaleY(.25)" }, "50%": { transform: "scaleY(1)" } },
        spinSlow: { to: { transform: "rotate(360deg)" } },
        blob: { "0%,100%": { borderRadius: "60% 40% 30% 70% / 60% 30% 70% 40%", transform: "translate(0,0) scale(1)" }, "50%": { borderRadius: "30% 60% 70% 40% / 50% 60% 30% 60%", transform: "translate(30px,-20px) scale(1.08)" } },
        pop: { "0%": { transform: "scale(.6)", opacity: "0" }, "70%": { transform: "scale(1.08)" }, "100%": { transform: "scale(1)", opacity: "1" } },
        sweep: { "0%": { backgroundPosition: "150% 0" }, "100%": { backgroundPosition: "-50% 0" } },
        sheen: { "0%": { transform: "translateX(-120%) skewX(-20deg)" }, "100%": { transform: "translateX(260%) skewX(-20deg)" } },
      },
      animation: {
        marquee: "marquee 28s linear infinite",
        floaty: "floaty 7s ease-in-out infinite",
        steam: "steam 2.8s ease-out infinite",
        eq: "eq 900ms ease-in-out infinite",
        "spin-slow": "spinSlow 14s linear infinite",
        blob: "blob 16s ease-in-out infinite",
        pop: "pop 420ms cubic-bezier(.34,1.56,.64,1) both",
        sheen: "sheen 1.1s ease-in-out",
        sweep: "sweep 6s linear infinite",
      },
      boxShadow: {
        glow: "0 10px 40px -10px rgba(249,115,22,.55)",
        soft: "0 1px 2px rgba(59,32,21,.05), 0 12px 32px -12px rgba(59,32,21,.18)",
        lift: "0 2px 4px rgba(59,32,21,.06), 0 24px 48px -16px rgba(59,32,21,.28)",
      },
    },
  },
  plugins: [],
} satisfies Config;
