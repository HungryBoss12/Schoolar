import type { NextConfig } from "next";
const worker = process.env.SCHOOLAR_TARGET === "worker";
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [],
  ...(worker ? { output: "export" } : {}),
  turbopack: {
    resolveAlias: {
      "schoolar-api": worker ? "./worker/client.ts" : "./app/actions.ts",
    },
  },
};
export default config;
