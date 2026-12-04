import type { NextConfig } from "next";
import path from "node:path";
const config: NextConfig = {
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  async redirects() {
    return [{ source: "/app", destination: "/learn", permanent: false }];
  },
};
export default config;
