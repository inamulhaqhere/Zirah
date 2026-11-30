import type { NextConfig } from "next";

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
};

export default nextConfig;
