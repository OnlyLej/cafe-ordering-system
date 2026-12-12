// next.config.ts
import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy. It ships in report-only mode first so a missed source shows up in the browser console
 * instead of breaking sign-in or payments. Set CSP_ENFORCE=1 once the console is quiet.
 */
/** Hosts the <am-lyrics> component fetches lyrics from (see its README, "Sources"). */
const LYRICS_HOSTS = ["https://lrc.red", "https://*.binimum.org", "https://lrclib.net", "https://api.spicylyrics.org", "https://*.workers.dev", "https://*.vercel.app", "https://*.supabase.co", "https://unison.boidu.dev", "https://unison.betterlyrics.org", "https://api.spotify.com"].join(" ");

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com https://apis.google.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://challenges.cloudflare.com " + LYRICS_HOSTS,
  "frame-src https://challenges.cloudflare.com https://*.firebaseapp.com https://accounts.google.com",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // Firebase's Google sign-in popup needs to keep a handle on the window that opened it.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: process.env.CSP_ENFORCE === "1" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The help center reads Markdown files at runtime; make sure they ship with the serverless bundle.
  outputFileTracingIncludes: { "/docs": ["./docs/**/*"] },
  images: { remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // API answers are personal or live, so nothing should keep a copy unless the route says so itself.
      { source: "/api/v1/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      { source: "/api/v1/account", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};
export default nextConfig;
