import type { NextConfig } from "next";

// Sent on every response. A partial CSP (no script-src) cannot break Next's inline
// bootstrap script, while still closing framing, <base> hijacking and plugin embedding.
// HSTS is deliberately absent: Vercel already sends it for *.vercel.app and a second
// copy would only duplicate the header.
export const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.vercel.run", "*.p2.mlaiworld.com", "127.0.0.1", "localhost"],
  /* config options here */
  // The preview is served through a proxy host; Next's on-demand image
  // optimizer fetches through that host and fails, so the photos fall back to
  // alt text. They are already sized for the layout, so serve them as-is.
  images: { unoptimized: true },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
