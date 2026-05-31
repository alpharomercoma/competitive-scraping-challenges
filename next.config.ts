import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure the OCR-image font is bundled into the serverless functions that
  // render runtime SVG images (lib/server/svg-image.ts reads it via fs).
  outputFileTracingIncludes: {
    "/api/**": ["./public/fonts/**"],
  },
};

export default nextConfig;
