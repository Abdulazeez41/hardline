import { exportCampaignReportMarkdown } from "@hardline/ai";
import { prisma } from "@hardline/database";
import { apiError, handleRouteError } from "@/lib/api-helpers";

export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> }
) {
  try {
    const { campaignId } = await context.params;
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") ?? "markdown";

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        project: true,
        serverVersion: { include: { server: true } },
        findings: true,
        validationResults: true,
      },
    });
    if (!campaign) return apiError("Campaign not found", 404);

    if (format === "json") {
      const content = JSON.stringify(campaign, null, 2);
      return new Response(content, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="hardline-campaign-${campaign.id}.json"`,
        },
      });
    }

    const md = exportCampaignReportMarkdown({
      projectName: campaign.project.name,
      serverName: campaign.serverVersion.server.name,
      versionName: campaign.serverVersion.versionName,
      campaignId: campaign.id,
      status: campaign.status,
      totalChecks: campaign.totalChecks,
      passedChecks: campaign.passedChecks,
      failedChecks: campaign.failedChecks,
      findings: campaign.findings,
      createdAt: new Date().toISOString(),
    });

    await prisma.exportedReport.create({
      data: {
        campaignId: campaign.id,
        format: "MARKDOWN",
        fileName: `hardline-campaign-${campaign.id}.md`,
        content: md,
      },
    });

    return new Response(md, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="hardline-campaign-${campaign.id}.md"`,
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
