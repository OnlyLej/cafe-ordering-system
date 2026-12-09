import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"], theme: { extend: { colors: { coffee: { 50: "#fff8f0", 500: "#b96b32", 700: "#713b20", 900: "#3b2015" } } } }, plugins: [] } satisfies Config;
