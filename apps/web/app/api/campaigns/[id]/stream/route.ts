import { prisma } from "@hardline/database";
import { subscribeToCampaign } from "@/services/validation-orchestrator";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      const existing = await prisma.campaign.findUnique({
        where: { id },
        include: { validationResults: { orderBy: { timestamp: "asc" } } },
      });
      if (!existing) {
        send("error", { message: "Campaign not found" });
        controller.close();
        return;
      }

      send("snapshot", {
        status: existing.status,
        totalChecks: existing.totalChecks,
        passedChecks: existing.passedChecks,
        failedChecks: existing.failedChecks,
        results: existing.validationResults,
      });

      if (existing.status !== "RUNNING" && existing.status !== "PENDING") {
        controller.close();
        return;
      }

      const unsub = subscribeToCampaign(id, (msg) => {
        send(msg.type, msg);
        if (msg.type === "campaign_complete" || msg.type === "error") {
          unsub();
          controller.close();
        }
      });

      req.signal.addEventListener("abort", () => {
        unsub();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
