import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // photo uploads go one file per request (25 MB each, see src/lib/library.ts)
  experimental: { serverActions: { bodySizeLimit: '26mb' } },
  serverExternalPackages: ['sharp'],
};

export default nextConfig;
