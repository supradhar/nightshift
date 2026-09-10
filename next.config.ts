import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces .next/standalone for the Dockerfile; harmless for `pnpm start`.
  output: "standalone",
  // The dev preview is opened via 127.0.0.1; without this Next blocks HMR and client chunks for that origin.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["unpdf"],
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
    },
  },
};

export default nextConfig;
