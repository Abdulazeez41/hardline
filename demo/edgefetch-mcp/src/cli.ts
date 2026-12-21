#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createEdgeFetchServer, type EdgeFetchVersion } from "./server.js";

function parseVersion(): EdgeFetchVersion {
  const arg = process.argv.find((a) => a.startsWith("--version="));
  const raw = arg ? arg.split("=")[1] : process.env.EDGEFETCH_VERSION;
  return raw === "v2" || raw === "v2-hardened" ? "v2-hardened" : "v1-insecure";
}

async function main() {
  const { server } = createEdgeFetchServer(parseVersion());
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("EdgeFetch MCP failed:", err);
  process.exit(1);
});
