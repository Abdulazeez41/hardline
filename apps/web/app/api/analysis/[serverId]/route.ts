import {
  AiConfigurationError,
  analyzeToolsInParallel,
  FireworksAiProvider,
} from "@hardline/ai";
import { prisma, Prisma } from "@hardline/database";
import { reviewServerConfiguration } from "@hardline/security-engine";
import { z } from "zod";
import {
  aiProviderErrorHttpStatus,
  apiError,
  apiOk,
  handleRouteError,
} from "@/lib/api-helpers";

const AnalyzeToolsBodySchema = z.object({
  versionId: z.string().min(1),
});

function getMaxConcurrency(): number {
  const raw = process.env.FIREWORKS_MAX_CONCURRENCY?.trim();
  const parsed = raw ? Number(raw) : 4;
  return Number.isFinite(parsed)
    ? Math.min(8, Math.max(1, Math.trunc(parsed)))
    : 4;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ serverId: string }> }
) {
  try {
    const { serverId } = await context.params;
    const server = await prisma.mCPServer.findUnique({
      where: { id: serverId },
      include: {
        versions: {
          orderBy: { createdAt: "asc" },
          include: { tools: { orderBy: { toolName: "asc" } } },
        },
      },
    });
    if (!server) return apiError("Server not found", 404);

    const configReview = reviewServerConfiguration({
      transportType: server.transportType,
      connectionConfig: (server.connectionConfig ?? {}) as Record<string, unknown>,
    });

    return apiOk({
      server: {
        id: server.id,
        name: server.name,
        transportType: server.transportType,
        status: server.status,
      },
      versions: server.versions,
      configReview,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ serverId: string }> }
) {
  try {
    const { serverId } = await context.params;
    const body = AnalyzeToolsBodySchema.parse(await req.json());

    const server = await prisma.mCPServer.findUnique({
      where: { id: serverId },
      include: {
        versions: {
          where: { id: body.versionId },
          include: { tools: { orderBy: { toolName: "asc" } } },
        },
      },
    });
    if (!server) return apiError("Server not found", 404);

    const version = server.versions[0];
    if (!version) return apiError("Server version not found", 404);
    if (version.tools.length === 0) {
      return apiError(
        "No discovered tools are available for this version. Run Discover & Scan first.",
        400
      );
    }

    const provider = new FireworksAiProvider();
    if (!provider.isConfigured()) {
      throw new AiConfigurationError(
        provider.configurationError ??
          "Fireworks AI is not configured. Set FIREWORKS_API_KEY in the web runtime environment to enable tool analysis."
      );
    }

    const { analyses, telemetry, failures, results } =
      await analyzeToolsInParallel(
        provider,
        version.tools.map((tool) => ({
          toolName: tool.toolName,
          description: tool.description,
          inputSchema:
            tool.inputSchema &&
            typeof tool.inputSchema === "object" &&
            !Array.isArray(tool.inputSchema)
              ? (tool.inputSchema as Record<string, unknown>)
              : {},
        })),
        getMaxConcurrency()
      );

    for (const result of results) {
      if (!result.analysis || !result.telemetry) continue;
      await prisma.mCPTool.update({
        where: {
          serverVersionId_toolName: {
            serverVersionId: version.id,
            toolName: result.toolName,
          },
        },
        data: {
          aiAnalysis: {
            ...result.analysis,
            telemetry: result.telemetry,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    }

    if (analyses.length === 0 && failures.length > 0) {
      const firstFailure = failures[0];
      return apiError(
        "Fireworks analysis failed for all tools",
        aiProviderErrorHttpStatus(firstFailure?.code, firstFailure?.statusCode),
        {
          code: firstFailure?.code ?? "PROVIDER_ERROR",
          category: firstFailure?.category ?? "PROVIDER",
          ...(typeof firstFailure?.statusCode === "number"
            ? { upstreamStatus: firstFailure.statusCode }
            : {}),
          failures,
        }
      );
    }

    return apiOk({
      serverId: server.id,
      versionId: version.id,
      versionName: version.versionName,
      analyzedCount: analyses.length,
      failedCount: failures.length,
      analyses,
      telemetry,
      failures,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
