import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { StdioConnectionConfig } from "@hardline/shared";
import { buildSafeProcessEnv, validateStdioConfig } from "./security.js";

export interface DiscoveredTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolCallOutcome {
  rawResponse: unknown;
  parsedPayload: unknown;
  isError: boolean;
  durationMs: number;
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function extractPayload(raw: unknown): unknown {
  if (
    raw &&
    typeof raw === "object" &&
    "content" in raw &&
    Array.isArray((raw as { content: unknown[] }).content)
  ) {
    const textItem = (raw as { content: Array<Record<string, unknown>> }).content.find(
      (c) => c.type === "text" && typeof c.text === "string"
    );
    if (textItem && typeof textItem.text === "string") {
      try {
        return JSON.parse(textItem.text);
      } catch {
        return { text: textItem.text };
      }
    }
  }
  return raw;
}

export class McpStdioSession {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private readonly config: StdioConnectionConfig;
  private connected = false;

  constructor(rawConfig: unknown) {
    this.config = validateStdioConfig(rawConfig);
  }

  async connect() {
    if (this.connected) return;
    const transport = new StdioClientTransport({
      command: this.config.command,
      args: this.config.args,
      env: buildSafeProcessEnv(this.config.env),
      cwd: this.config.cwd,
      stderr: "pipe",
    });
    const client = new Client(
      { name: "hardline-validator", version: "0.1.0" },
      { capabilities: {} }
    );
    try {
      await withTimeout(client.connect(transport), this.config.timeoutMs, "MCP connect");
      this.client = client;
      this.transport = transport;
      this.connected = true;
    } catch (err) {
      await transport.close().catch(() => {});
      throw err;
    }
  }

  async listTools(): Promise<DiscoveredTool[]> {
    if (!this.client || !this.connected) throw new Error("Not connected");
    const res = await withTimeout(this.client.listTools(), this.config.timeoutMs, "listTools");
    return res.tools.map((t) => ({
      name: t.name,
      description: t.description ?? "",
      inputSchema: (t.inputSchema ?? {}) as Record<string, unknown>,
    }));
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<ToolCallOutcome> {
    if (!this.client || !this.connected) throw new Error("Not connected");
    const start = Date.now();
    const raw = await withTimeout(
      this.client.callTool({ name, arguments: args }),
      this.config.timeoutMs,
      `callTool(${name})`
    );
    const isError = Boolean(
      raw && typeof raw === "object" && "isError" in raw && (raw as { isError?: boolean }).isError
    );
    return {
      rawResponse: raw,
      parsedPayload: extractPayload(raw),
      isError,
      durationMs: Date.now() - start,
    };
  }

  async disconnect() {
    this.connected = false;
    if (this.client) {
      await this.client.close().catch(() => {});
      this.client = null;
    }
    if (this.transport) {
      await this.transport.close().catch(() => {});
      this.transport = null;
    }
  }
}
