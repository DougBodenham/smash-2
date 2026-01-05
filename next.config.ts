import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Allow data URLs for base64 encoded product images
    dangerouslyAllowSVG: true,
    remotePatterns: [],
  },
};

export default nextConfig;
