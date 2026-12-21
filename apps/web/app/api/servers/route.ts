import { prisma, Prisma } from "@hardline/database";
import { validateStdioConfig } from "@hardline/mcp-core";
import { redactSecrets } from "@hardline/shared";
import { z } from "zod";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

const CreateServerSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(1).max(120),
  description: z.string().max(1000).optional().default(""),
  transportType: z.enum(["STDIO", "STREAMABLE_HTTP"]).default("STDIO"),
  versionName: z.string().min(1).max(60).default("v1.0.0"),
  connectionConfig: z.record(z.string(), z.unknown()),
});

export async function GET() {
  try {
    const servers = await prisma.mCPServer.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        versions: {
          orderBy: { createdAt: "asc" },
          include: {
            tools: { orderBy: { toolName: "asc" } },
            _count: { select: { tools: true, campaigns: true } },
          },
        },
      },
    });
    return apiOk({ servers });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = CreateServerSchema.parse(await req.json());
    const validated =
      body.transportType === "STDIO"
        ? validateStdioConfig(body.connectionConfig)
        : body.connectionConfig;

    const server = await prisma.mCPServer.create({
      data: {
        projectId: body.projectId,
        name: body.name,
        description: body.description,
        transportType: body.transportType,
        connectionConfig: redactSecrets(validated) as Prisma.InputJsonValue,
        status: "DISCONNECTED",
        versions: {
          create: {
            versionName: body.versionName,
            versionHash: `ver-${Date.now().toString(36)}`,
            description: "Registered version",
          },
        },
      },
      include: { versions: true },
    });
    return apiOk({ server }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
