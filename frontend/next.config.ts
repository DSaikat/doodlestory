import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // The shared catalog lives in the repo root, so Turbopack must see the parent folder.
  turbopack: { root: path.join(import.meta.dirname, "..") },
};

export default nextConfig;
