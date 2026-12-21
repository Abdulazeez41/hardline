import { prisma } from "@hardline/database";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const server = await prisma.mCPServer.update({
      where: { id },
      data: { status: "DISCONNECTED" },
    });
    return apiOk({ disconnected: true, server });
  } catch (err) {
    return handleRouteError(err);
  }
}
