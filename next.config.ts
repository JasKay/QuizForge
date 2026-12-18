import type { NextConfig } from "next";
import path from "node:path";
import { aliases } from "./lib/app-routes";
const config: NextConfig = {
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  outputFileTracingIncludes: { "/marketing/*": ["./public/marketing/*.html"] },
  async rewrites() {
    return { beforeFiles: [{ source: "/marketing/:slug.html", destination: "/site-pages/:slug" }, { source: "/", destination: "/marketing/index.html" }, { source: "/welcome", destination: "/marketing/index.html" }] };
  },
  async redirects() {
    return [
      ...["hcascquiz.vercel.app", "quizforge-lilac.vercel.app"].map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host.replaceAll(".", "\\.") }],
        destination: "https://www.triviaclan.com/:path*",
        permanent: false,
      })),
      ...Object.entries(aliases).map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
};
export default config;
