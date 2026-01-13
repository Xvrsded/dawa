import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Build tidak akan gagal walau ada error di TypeScript
    ignoreBuildErrors: true,
  },
  eslint: {
    // Build tidak akan gagal walau ada error lint
    ignoreDuringBuilds: true,
  },
  images: {
    // Penting untuk hosting statis (tanpa image optimizer server)
    unoptimized: true,
  },
};

export default nextConfig;
