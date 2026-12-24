import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@mizan/core", "@mizan/db", "@mizan/ai", "@mizan/connectors", "@mizan/export"],
  serverExternalPackages: ["@prisma/client", "prisma"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
