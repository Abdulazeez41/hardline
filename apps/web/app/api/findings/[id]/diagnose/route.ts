import { diagnoseSecurityFinding, FireworksAiProvider } from "@hardline/ai";
import { prisma, Prisma } from "@hardline/database";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const finding = await prisma.finding.findUnique({
      where: { id },
      include: { validationResult: true },
    });
    if (!finding) return apiError("Finding not found", 404);

    const provider = new FireworksAiProvider();
    const { diagnosis, telemetry } = await diagnoseSecurityFinding(provider, {
      title: finding.title,
      category: finding.category,
      severity: finding.severity,
      description: finding.description,
      evidence: finding.evidence,
      validationContext: finding.validationResult
        ? {
            checkName: finding.validationResult.checkName,
            targetToolName: finding.validationResult.targetToolName,
            status: finding.validationResult.status,
            expectedBehaviour: finding.validationResult.expectedBehaviour,
            actualBehaviour: finding.validationResult.actualBehaviour,
          }
        : undefined,
    });

    const updated = await prisma.finding.update({
      where: { id },
      data: {
        // AI content is advisory and stored separately from deterministic fields.
        aiDiagnosis: {
          ...diagnosis,
          telemetry,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    return apiOk({ finding: updated, diagnosis, telemetry });
  } catch (err) {
    return handleRouteError(err);
  }
}
