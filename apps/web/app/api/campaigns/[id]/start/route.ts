import { apiOk, handleRouteError } from "@/lib/api-helpers";
import { runValidationCampaign } from "@/services/validation-orchestrator";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const campaign = await runValidationCampaign(id);
    return apiOk({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}
