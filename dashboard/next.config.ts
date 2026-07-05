import type { NextConfig } from "next";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Server-side proxy to the FastAPI backend: the browser always talks
  // same-origin (/api/backend/*), so an http-only EC2 backend works from
  // an https Vercel deployment without mixed-content issues.
  async rewrites() {
    return [
      {
        source: "/api/backend/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
  // The dashboard reads eval reports and the docs corpus from the repo
  // root (outside this app dir) — include them in serverless bundles.
  outputFileTracingIncludes: {
    "/**": ["../evals/runs/**", "../docs_corpus/**"],
  },
};

export default nextConfig;
