import { prisma, Prisma } from "@hardline/database";
import { McpStdioSession } from "@hardline/mcp-core";
import {
  analyzeToolSchema,
  runDefensiveValidation,
  scanToolMetadata,
  type ValidationCheckOutput,
} from "@hardline/security-engine";

export interface CampaignStreamEvent {
  type: "status" | "check_complete" | "campaign_complete" | "error";
  campaignId: string;
  payload: unknown;
  timestamp: string;
}

type StreamListener = (event: CampaignStreamEvent) => void;

const g = globalThis as unknown as {
  __hardlineListeners?: Map<string, Set<StreamListener>>;
  __hardlineControllers?: Map<string, AbortController>;
};

const listeners =
  g.__hardlineListeners ?? (g.__hardlineListeners = new Map<string, Set<StreamListener>>());
const controllers =
  g.__hardlineControllers ?? (g.__hardlineControllers = new Map<string, AbortController>());

function emit(campaignId: string, type: CampaignStreamEvent["type"], payload: unknown) {
  const subs = listeners.get(campaignId);
  if (!subs) return;
  const evt: CampaignStreamEvent = {
    type,
    campaignId,
    payload,
    timestamp: new Date().toISOString(),
  };
  for (const fn of subs) {
    try {
      fn(evt);
    } catch {
      // closed listener
    }
  }
}

export function subscribeToCampaign(campaignId: string, fn: StreamListener): () => void {
  let set = listeners.get(campaignId);
  if (!set) {
    set = new Set();
    listeners.set(campaignId, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
    if (set && set.size === 0) listeners.delete(campaignId);
  };
}

export async function cancelCampaign(campaignId: string): Promise<boolean> {
  const ctrl = controllers.get(campaignId);
  if (ctrl) {
    ctrl.abort();
    controllers.delete(campaignId);
  }
  const existing = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!existing) return false;
  if (existing.status === "RUNNING" || existing.status === "PENDING") {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: "CANCELLED", completedAt: new Date() },
    });
    emit(campaignId, "campaign_complete", { status: "CANCELLED" });
  }
  return true;
}

export function mergeVersionConfig(
  baseConfig: unknown,
  overrideConfig: unknown
): Record<string, unknown> {
  const base = baseConfig && typeof baseConfig === "object" ? (baseConfig as Record<string, unknown>) : {};
  const override =
    overrideConfig && typeof overrideConfig === "object"
      ? (overrideConfig as Record<string, unknown>)
      : {};
  return { ...base, ...override };
}

export async function connectAndScanServer(
  serverId: string,
  versionId?: string,
  connectionOverride?: Record<string, unknown>
) {
  const server = await prisma.mCPServer.findUnique({
    where: { id: serverId },
    include: { versions: { orderBy: { createdAt: "asc" } } },
  });
  if (!server) throw new Error("MCP Server not found");

  const version = versionId
    ? server.versions.find((v) => v.id === versionId)
    : server.versions[0];
  if (!version) throw new Error("Server version not found");

  const config = mergeVersionConfig(
    mergeVersionConfig(server.connectionConfig, version.connectionOverride),
    connectionOverride ?? {}
  );
  const session = new McpStdioSession(config);

  try {
    await session.connect();
    const discovered = await session.listTools();

    const persistedTools = [];
    for (const tool of discovered) {
      const staticRiskFlags = [
        ...scanToolMetadata({ toolName: tool.name, description: tool.description }),
        ...analyzeToolSchema({ toolName: tool.name, inputSchema: tool.inputSchema }),
      ];

      const row = await prisma.mCPTool.upsert({
        where: {
          serverVersionId_toolName: {
            serverVersionId: version.id,
            toolName: tool.name,
          },
        },
        update: {
          description: tool.description,
          inputSchema: tool.inputSchema as Prisma.InputJsonValue,
          staticRiskFlags: staticRiskFlags as unknown as Prisma.InputJsonValue,
          discoveredAt: new Date(),
        },
        create: {
          serverVersionId: version.id,
          toolName: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema as Prisma.InputJsonValue,
          staticRiskFlags: staticRiskFlags as unknown as Prisma.InputJsonValue,
        },
      });
      persistedTools.push(row);
    }

    await prisma.mCPServer.update({
      where: { id: server.id },
      data: { status: "CONNECTED", lastConnectedAt: new Date() },
    });

    return {
      connected: true,
      versionId: version.id,
      versionName: version.versionName,
      tools: persistedTools,
    };
  } catch (err) {
    await prisma.mCPServer.update({
      where: { id: server.id },
      data: { status: "ERROR" },
    });
    throw err;
  } finally {
    await session.disconnect();
  }
}

export async function runValidationCampaign(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      serverVersion: {
        include: { server: true, tools: true },
      },
      validationSuite: true,
    },
  });
  if (!campaign) throw new Error("Campaign not found");

  const ctrl = new AbortController();
  controllers.set(campaignId, ctrl);

  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: "RUNNING", startedAt: new Date() },
  });
  emit(campaignId, "status", { status: "RUNNING" });

  const config = mergeVersionConfig(
    campaign.serverVersion.server.connectionConfig,
    campaign.serverVersion.connectionOverride
  );
  const isControlledFixture = Boolean(config.isControlledFixture);
  const meta = (campaign.serverVersion.metadata ?? {}) as {
    fixtureKind?: "vaultnotes" | "edgefetch";
  };

  const session = new McpStdioSession(config);
  try {
    await session.connect();
    const liveTools = await session.listTools();

    // Keep discovered tools fresh in DB
    for (const tool of liveTools) {
      const flags = [
        ...scanToolMetadata({ toolName: tool.name, description: tool.description }),
        ...analyzeToolSchema({ toolName: tool.name, inputSchema: tool.inputSchema }),
      ];
      await prisma.mCPTool.upsert({
        where: {
          serverVersionId_toolName: {
            serverVersionId: campaign.serverVersionId,
            toolName: tool.name,
          },
        },
        update: {
          description: tool.description,
          inputSchema: tool.inputSchema as Prisma.InputJsonValue,
          staticRiskFlags: flags as unknown as Prisma.InputJsonValue,
          discoveredAt: new Date(),
        },
        create: {
          serverVersionId: campaign.serverVersionId,
          toolName: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema as Prisma.InputJsonValue,
          staticRiskFlags: flags as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const checks: ValidationCheckOutput[] = await runDefensiveValidation({
      transportType: campaign.serverVersion.server.transportType,
      connectionConfig: config,
      tools: liveTools.map((t) => ({
        toolName: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      })),
      isControlledFixture,
      fixtureKind: meta.fixtureKind,
      invokeFixtureTool: isControlledFixture
        ? (toolName, args) => session.callTool(toolName, args)
        : undefined,
      onCheckComplete: (check) => {
        emit(campaignId, "check_complete", check);
      },
    });

    let passed = 0;
    let failed = 0;
    let errors = 0;

    for (const check of checks) {
      if (check.status === "PASSED") passed += 1;
      else if (check.status === "FAILED") failed += 1;
      else if (check.status === "ERROR") errors += 1;

      const vr = await prisma.validationResult.create({
        data: {
          campaignId,
          category: check.category,
          targetToolName: check.targetToolName,
          checkName: check.checkName,
          status: check.status,
          observedEvidence: check.observedEvidence as Prisma.InputJsonValue,
          expectedBehaviour: check.expectedBehaviour,
          actualBehaviour: check.actualBehaviour,
        },
      });

      if (check.finding) {
        await prisma.finding.create({
          data: {
            campaignId,
            validationResultId: vr.id,
            category: check.category,
            severity: check.finding.severity,
            title: check.finding.title,
            description: check.finding.description,
            evidence: check.observedEvidence as Prisma.InputJsonValue,
            suggestedPatch: check.finding.suggestedPatch ?? null,
          },
        });
      }
    }

    const finalCampaign = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        status: ctrl.signal.aborted ? "CANCELLED" : "COMPLETED",
        completedAt: new Date(),
        totalChecks: checks.length,
        passedChecks: passed,
        failedChecks: failed,
        errorCount: errors,
      },
      include: {
        serverVersion: { include: { server: true } },
        validationResults: true,
        findings: true,
      },
    });

    emit(campaignId, "campaign_complete", {
      status: finalCampaign.status,
      totalChecks: finalCampaign.totalChecks,
      passedChecks: finalCampaign.passedChecks,
      failedChecks: finalCampaign.failedChecks,
    });

    return finalCampaign;
  } catch (err) {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: "ERROR", completedAt: new Date(), errorCount: { increment: 1 } },
    });
    emit(campaignId, "error", {
      message: err instanceof Error ? err.message : "Campaign failed",
    });
    throw err;
  } finally {
    controllers.delete(campaignId);
    await session.disconnect();
  }
}
