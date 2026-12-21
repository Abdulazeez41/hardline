import path from "node:path";
import {
  StdioConnectionConfigSchema,
  type StdioConnectionConfig,
} from "@hardline/shared";

const SHELL_META_REGEX = /[;&|`$<>\\\r\n]/;
const DEFAULT_ALLOWED = ["node", "npx", "tsx", "python3", "uvx"];

export class McpSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpSecurityError";
  }
}

export function getAllowedExecutables(): string[] {
  const raw = process.env.MCP_ALLOWED_EXECUTABLES;
  if (!raw || !raw.trim()) return DEFAULT_ALLOWED;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function validateStdioConfig(rawConfig: unknown): StdioConnectionConfig {
  if (process.env.MCP_ALLOW_LOCAL_STDIO === "false") {
    throw new McpSecurityError(
      "Local STDIO execution is disabled (MCP_ALLOW_LOCAL_STDIO=false)."
    );
  }

  const parsed = StdioConnectionConfigSchema.safeParse(rawConfig);
  if (!parsed.success) {
    throw new McpSecurityError(
      `Invalid STDIO config: ${parsed.error.issues.map((i) => i.message).join("; ")}`
    );
  }

  const config = parsed.data;
  if (!config.approvedByUser) {
    throw new McpSecurityError(
      "Explicit user approval is required before launching a local MCP executable."
    );
  }
  if (SHELL_META_REGEX.test(config.command)) {
    throw new McpSecurityError(
      `Executable "${config.command}" contains disallowed shell metacharacters.`
    );
  }

  const allowed = getAllowedExecutables();
  const baseName = path.basename(config.command);
  if (!allowed.some((a) => a === config.command || a === baseName)) {
    throw new McpSecurityError(
      `Executable "${config.command}" is not in the allowlist (${allowed.join(", ")}).`
    );
  }

  return config;
}

export function buildSafeProcessEnv(
  explicitEnv: Record<string, string> = {}
): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const key of ["PATH", "HOME", "LANG", "TERM", "NODE_ENV"]) {
    const val = process.env[key];
    if (val !== undefined) safe[key] = val;
  }
  const blocked = [/^DATABASE_URL$/i, /^FIREWORKS_/i, /^OPENAI_/i, /^ANTHROPIC_/i, /^AWS_/i];
  for (const [k, v] of Object.entries(explicitEnv)) {
    if (!blocked.some((p) => p.test(k))) safe[k] = v;
  }
  return safe;
}
