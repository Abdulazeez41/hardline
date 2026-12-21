import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";
import { cancelCampaign } from "@/services/validation-orchestrator";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ok = await cancelCampaign(id);
    if (!ok) return apiError("Campaign not found", 404);
    return apiOk({ cancelled: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
