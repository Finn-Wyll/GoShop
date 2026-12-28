import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The leaflet reader opens these files by name, so a hosted build has to be told to bring them.
  outputFileTracingIncludes: {
    "/api/leaflets": ["./node_modules/@gutenye/ocr-models/assets/*", "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*"],
  },
  outputFileTracingExcludes: {
    "/api/*": ["./node_modules/onnxruntime-node/bin/napi-v6/{darwin,win32}/**/*", "./node_modules/onnxruntime-node/bin/napi-v6/linux/arm64/**/*", "./.goshop/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
