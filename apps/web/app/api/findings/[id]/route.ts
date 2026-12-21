import { prisma } from "@hardline/database";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const finding = await prisma.finding.findUnique({
      where: { id },
      include: {
        campaign: { include: { serverVersion: { include: { server: true } } } },
        validationResult: true,
      },
    });
    if (!finding) return apiError("Finding not found", 404);
    return apiOk({ finding });
  } catch (err) {
    return handleRouteError(err);
  }
}
