import type { NextConfig } from "next";

/** Project Pages fallback: https://xdogtrekking.github.io/admin/ */
const repoName = "admin";
const useBasePath = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  ...(useBasePath
    ? {
        basePath: `/${repoName}`,
        assetPrefix: `/${repoName}/`,
      }
    : {}),
};

export default nextConfig;
