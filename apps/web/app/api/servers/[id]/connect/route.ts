import { z } from "zod";
import { apiOk, handleRouteError } from "@/lib/api-helpers";
import { connectAndScanServer } from "@/services/validation-orchestrator";

const Body = z
  .object({
    versionId: z.string().optional(),
    connectionConfig: z.record(z.string(), z.unknown()).optional(),
  })
  .optional();

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = Body.parse(await req.json().catch(() => ({})));
    const result = await connectAndScanServer(
      id,
      body?.versionId,
      body?.connectionConfig
    );
    return apiOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
