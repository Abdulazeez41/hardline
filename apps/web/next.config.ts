import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function newestMtimeMs(dir: string): number {
  let newest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      newest = Math.max(newest, newestMtimeMs(fullPath));
    } else if (entry.isFile()) {
      newest = Math.max(newest, fs.statSync(fullPath).mtimeMs);
    }
  }
  return newest;
}

function assertWorkspaceBuildsFresh() {
  const workspaceRoot = path.resolve(process.cwd(), "../..");
  const packages = ["shared", "database", "security-engine", "mcp-core", "ai"];
  const stale: string[] = [];

  for (const pkg of packages) {
    const srcDir = path.join(workspaceRoot, "packages", pkg, "src");
    const distIndex = path.join(
      workspaceRoot,
      "packages",
      pkg,
      "dist",
      "index.js"
    );
    if (!fs.existsSync(srcDir)) continue;
    if (!fs.existsSync(distIndex)) {
      stale.push(`@hardline/${pkg} (missing dist/index.js)`);
      continue;
    }
    if (newestMtimeMs(srcDir) > fs.statSync(distIndex).mtimeMs) {
      stale.push(`@hardline/${pkg}`);
    }
  }

  if (stale.length > 0) {
    throw new Error(
      `Stale workspace build artifacts detected: ${stale.join(
        ", "
      )}. Run \`pnpm build:packages\` before starting or building @hardline/web.`
    );
  }
}

assertWorkspaceBuildsFresh();

const nextConfig: NextConfig = {
  transpilePackages: [
    "@hardline/shared",
    "@hardline/security-engine",
    "@hardline/ai",
  ],
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "@modelcontextprotocol/sdk",
    "@hardline/database",
    "@hardline/mcp-core",
  ],
};

export default nextConfig;
