import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Build tidak akan gagal walau ada error di TypeScript
    ignoreBuildErrors: true,
  },

  images: {
    // Penting untuk hosting statis (tanpa image optimizer server)
    unoptimized: true,
  },
  output: "standalone",
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
