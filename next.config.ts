import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off: Picksy uses the previous caching model
  // (`export const dynamic` / `export const revalidate`) described in §11.1
  // of PLAN.md. See DECISIONS.md.
  cacheComponents: false,
  partialPrefetching: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
