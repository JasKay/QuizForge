import type { NextConfig } from "next";
import path from "node:path";
import { aliases } from "./lib/app-routes";
const config: NextConfig = {
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  async redirects() {
    return Object.entries(aliases).map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};
export default config;
