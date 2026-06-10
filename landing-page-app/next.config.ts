import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
    ],
  },
  // Disable Turbopack, use Webpack instead
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    turbo: {
      rules: {},
    },
  },
};

export default nextConfig;
