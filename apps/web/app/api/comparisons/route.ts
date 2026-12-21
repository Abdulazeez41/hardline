import { prisma, Prisma } from "@hardline/database";
import { compareCampaignFindings } from "@hardline/security-engine";
import { z } from "zod";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

const CreateComparisonBody = z.object({
  baselineCampaignId: z.string().min(1),
  candidateCampaignId: z.string().min(1),
});

export async function GET() {
  try {
    const comparisons = await prisma.campaignComparison.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        baselineCampaign: {
          include: { serverVersion: { include: { server: true } } },
        },
        candidateCampaign: {
          include: { serverVersion: { include: { server: true } } },
        },
      },
    });
    return apiOk({ comparisons });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = CreateComparisonBody.parse(await req.json());
    const [baseline, candidate] = await Promise.all([
      prisma.campaign.findUnique({
        where: { id: body.baselineCampaignId },
        include: { findings: true },
      }),
      prisma.campaign.findUnique({
        where: { id: body.candidateCampaignId },
        include: { findings: true },
      }),
    ]);
    if (!baseline || !candidate) {
      return apiError("Baseline or candidate campaign not found", 404);
    }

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
      include: {
        baselineCampaign: {
          include: { serverVersion: { include: { server: true } } },
        },
        candidateCampaign: {
          include: { serverVersion: { include: { server: true } } },
        },
      },
    });

    return apiOk({ comparison }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
