import { prisma } from "@hardline/database";
import { z } from "zod";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

const CreateCampaignSchema = z.object({
  projectId: z.string().min(1),
  serverVersionId: z.string().min(1),
  validationSuiteId: z.string().min(1).optional(),
});

export async function GET() {
  try {
    const [campaigns, suites] = await Promise.all([
      prisma.campaign.findMany({
        orderBy: { startedAt: "desc" },
        take: 40,
        include: {
          serverVersion: { include: { server: true } },
          validationSuite: true,
          _count: { select: { findings: true, validationResults: true } },
        },
      }),
      prisma.validationSuite.findMany({ orderBy: { createdAt: "asc" } }),
    ]);
    return apiOk({ campaigns, suites });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = CreateCampaignSchema.parse(await req.json());
    let suiteId = body.validationSuiteId;
    if (!suiteId) {
      const firstSuite = await prisma.validationSuite.findFirst({
        where: { projectId: body.projectId },
      });
      if (!firstSuite) throw new Error("No validation suite found");
      suiteId = firstSuite.id;
    }

    const campaign = await prisma.campaign.create({
      data: {
        projectId: body.projectId,
        serverVersionId: body.serverVersionId,
        validationSuiteId: suiteId,
        status: "PENDING",
      },
      include: {
        serverVersion: { include: { server: true } },
        validationSuite: true,
      },
    });
    return apiOk({ campaign }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
