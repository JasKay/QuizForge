import type { NextConfig } from "next";
import path from "node:path";
import { aliases } from "./lib/app-routes";
const config: NextConfig = {
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  async rewrites() {
    return (process.env.DISCORD_DUEL_ENABLED === "1" || process.env.DISCORD_DUEL_AUTO_ENABLED === "1") && process.env.DISCORD_DUEL_ROOT === "1"
      ? { beforeFiles: [{ source: "/", destination: "/arcade/discord-duel" }], afterFiles: [], fallback: [] }
      : [];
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
