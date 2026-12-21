import { prisma } from "@hardline/database";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId");
    const findings = await prisma.finding.findMany({
      where: campaignId ? { campaignId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        campaign: {
          include: {
            serverVersion: { include: { server: true } },
          },
        },
        validationResult: true,
      },
    });
    return apiOk({ findings });
  } catch (err) {
    return handleRouteError(err);
  }
}
