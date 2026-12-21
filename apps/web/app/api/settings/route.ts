import { FireworksAiProvider } from "@hardline/ai";
import { getAllowedExecutables } from "@hardline/mcp-core";
import { apiOk } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = new FireworksAiProvider();
  return apiOk({
    ai: {
      provider: provider.providerName,
      configured: provider.isConfigured(),
      configurationError: provider.configurationError ?? null,
      analysisModel: provider.analysisModel,
      judgeModel: provider.judgeModel,
      baseUrl: provider.baseUrl,
      timeoutMs: provider.timeoutMs,
      maxRetries: provider.maxRetries,
      maxOutputTokens: provider.maxOutputTokens,
    },
    security: {
      localStdioEnabled: process.env.MCP_ALLOW_LOCAL_STDIO !== "false",
      allowedExecutables: getAllowedExecutables(),
      defaultTimeoutMs: Number(process.env.MCP_DEFAULT_TIMEOUT_MS ?? 10000),
      fixtureOnlyValidation: true,
    },
  });
}
