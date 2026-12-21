#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createVaultNotesServer } from "./server.js";
import type { VaultNotesVersion } from "./workspace.js";

function parseVersion(): VaultNotesVersion {
  const arg = process.argv.find((a) => a.startsWith("--version="));
  const raw = arg ? arg.split("=")[1] : process.env.VAULTNOTES_VERSION;
  return raw === "v2" || raw === "v2-hardened" ? "v2-hardened" : "v1-insecure";
}

async function main() {
  const { server } = createVaultNotesServer(parseVersion());
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("VaultNotes MCP failed:", err);
  process.exit(1);
});
