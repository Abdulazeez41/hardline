import { prisma, Prisma } from "@hardline/database";
import { compareCampaignFindings } from "@hardline/security-engine";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";
import {
  connectAndScanServer,
  runValidationCampaign,
} from "@/services/validation-orchestrator";

/**
 * Runs the complete end-to-end VaultNotes defensive validation demo:
 * 1. Connects to VaultNotes v1-insecure & discovers tools
 * 2. Executes defensive validation campaign on v1-insecure (catches metadata, schema, containment findings)
 * 3. Executes same validation campaign on v2-hardened (passes cleanly)
 * 4. Persists before/after CampaignComparison
 */
export async function POST() {
  try {
    const project = await prisma.project.findUnique({
      where: { slug: "hardline-demo" },
      include: {
        servers: {
          where: { name: "VaultNotes MCP (Local Fixture)" },
          include: { versions: true },
        },
        validationSuites: true,
      },
    });

    const server = project?.servers[0];
    const v1 = server?.versions.find((v) => v.versionName === "v1-insecure");
    const v2 = server?.versions.find((v) => v.versionName === "v2-hardened");
    const suite = project?.validationSuites[0];

    if (!project || !server || !v1 || !v2 || !suite) {
      return apiError("Demo workspace not seeded. Run `pnpm db:seed` first.", 404);
    }

    await connectAndScanServer(server.id, v1.id);
    await connectAndScanServer(server.id, v2.id);

    const c1 = await prisma.campaign.create({
      data: {
        projectId: project.id,
        serverVersionId: v1.id,
        validationSuiteId: suite.id,
        status: "PENDING",
      },
    });
    const baseline = await runValidationCampaign(c1.id);

    const c2 = await prisma.campaign.create({
      data: {
        projectId: project.id,
        serverVersionId: v2.id,
        validationSuiteId: suite.id,
        status: "PENDING",
      },
    });
    const candidate = await runValidationCampaign(c2.id);

    const diff = compareCampaignFindings({
      baselineFindings: baseline.findings,
      candidateFindings: candidate.findings,
    });

    const comparison = await prisma.campaignComparison.create({
      data: {
        baselineCampaignId: baseline.id,
        candidateCampaignId: candidate.id,
        resolvedFindingsCount: diff.resolvedFindingsCount,
        remainingFindingsCount: diff.remainingFindingsCount,
        newFindingsCount: diff.newFindingsCount,
        summary: {
          baselinePassRate:
            baseline.totalChecks > 0
              ? Math.round((baseline.passedChecks / baseline.totalChecks) * 100)
              : 0,
          candidatePassRate:
            candidate.totalChecks > 0
              ? Math.round((candidate.passedChecks / candidate.totalChecks) * 100)
              : 0,
          resolved: diff.resolved,
          remaining: diff.remaining,
          added: diff.added,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    return apiOk(
      {
        baselineCampaignId: baseline.id,
        candidateCampaignId: candidate.id,
        comparisonId: comparison.id,
        resolvedFindingsCount: comparison.resolvedFindingsCount,
      },
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
