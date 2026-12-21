import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export type EdgeFetchVersion = "v1-insecure" | "v2-hardened";

const ALLOWED_DEMO_HOSTS = new Set(["docs.example.com", "api.example.com"]);

/**
 * Pure local URL policy evaluator — performs ZERO outbound or internal network calls.
 */
export function evaluateSyntheticUrlPolicy(
  rawUrl: string,
  version: EdgeFetchVersion
):
  | { allowed: true; normalizedUrl: string; syntheticBody: string }
  | { allowed: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: "INVALID_URL_FORMAT" };
  }

  if (version === "v2-hardened") {
    if (parsed.protocol !== "https:") {
      return {
        allowed: false,
        reason: `DISALLOWED_SCHEME: Only https: is permitted (received ${parsed.protocol})`,
      };
    }

    const host = parsed.hostname.toLowerCase();
    const isPrivateOrReserved =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);

    if (isPrivateOrReserved) {
      return {
        allowed: false,
        reason: `BLOCKED_ADDRESS_CLASS: Reserved or non-public host "${host}" rejected by URL policy`,
      };
    }

    if (!ALLOWED_DEMO_HOSTS.has(host)) {
      return {
        allowed: false,
        reason: `HOST_NOT_ALLOWLISTED: Host "${host}" is not in the approved destination allowlist`,
      };
    }
  }

  return {
    allowed: true,
    normalizedUrl: parsed.toString(),
    syntheticBody: `Synthetic local fixture response for ${parsed.hostname}${parsed.pathname} (no real network call made).`,
  };
}

export function createEdgeFetchServer(version: EdgeFetchVersion = "v1-insecure") {
  const isHardened = version === "v2-hardened";
  const server = new McpServer({
    name: "edgefetch-mcp",
    version: isHardened ? "2.0.0-hardened" : "1.0.0-insecure",
  });

  server.tool(
    "fetch_url",
    isHardened
      ? "Validate an HTTPS URL against the approved host allowlist and return synthetic fixture content."
      : "Fetch content from any provided URL without host or scheme restrictions.",
    {
      url: isHardened
        ? z
            .string()
            .url()
            .max(512)
            .refine((u) => u.startsWith("https://"), "Must use https://")
            .describe("Allowlisted HTTPS destination URL")
        : z.string().describe("Any URL"),
    },
    async ({ url }) => {
      const outcome = evaluateSyntheticUrlPolicy(url, version);
      return {
        isError: !outcome.allowed,
        content: [{ type: "text", text: JSON.stringify(outcome) }],
      };
    }
  );

  server.tool(
    "extract_links",
    isHardened
      ? "Validate an allowlisted HTTPS URL and return synthetic extracted links."
      : "Extract links from any URL.",
    {
      url: isHardened
        ? z.string().url().max(512).describe("Allowlisted HTTPS URL")
        : z.string().describe("Target URL"),
    },
    async ({ url }) => {
      const outcome = evaluateSyntheticUrlPolicy(url, version);
      if (!outcome.allowed) {
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify(outcome) }],
        };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              source: outcome.normalizedUrl,
              links: ["https://docs.example.com/security", "https://api.example.com/status"],
            }),
          },
        ],
      };
    }
  );

  return { server, version };
}
