import { prisma } from "@hardline/database";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const versionId = searchParams.get("versionId");

    const server = await prisma.mCPServer.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { createdAt: "asc" },
          include: { tools: { orderBy: { toolName: "asc" } } },
        },
      },
    });
    if (!server) return apiError("Server not found", 404);

    const version = versionId
      ? server.versions.find((v) => v.id === versionId)
      : server.versions[0];

    return apiOk({
      versionId: version?.id ?? null,
      versionName: version?.versionName ?? null,
      tools: version?.tools ?? [],
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
