import { prisma } from "@hardline/database";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const comparison = await prisma.campaignComparison.findUnique({
      where: { id },
      include: {
        baselineCampaign: {
          include: {
            serverVersion: { include: { server: true } },
            findings: true,
          },
        },
        candidateCampaign: {
          include: {
            serverVersion: { include: { server: true } },
            findings: true,
          },
        },
      },
    });
    if (!comparison) return apiError("Comparison not found", 404);
    return apiOk({ comparison });
  } catch (err) {
    return handleRouteError(err);
  }
}
