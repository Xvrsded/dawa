import type { NextConfig } from "next";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  clientsClaim: true,
  disable: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  typescript: {
    // Build tidak akan gagal walau ada error di TypeScript
    ignoreBuildErrors: true,
  },

  turbopack: {},

  images: {
    // Penting untuk hosting statis (tanpa image optimizer server)
    unoptimized: true,
  },
  output: "standalone",
  turbopack: {},
};

export default withPWA(nextConfig);
