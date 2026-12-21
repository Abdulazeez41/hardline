import { prisma } from "@hardline/database";
import { z } from "zod";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

const CreateProjectSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(1000).optional().default(""),
});

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { servers: true, campaigns: true, validationSuites: true } },
      },
    });
    return apiOk({ projects });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = CreateProjectSchema.parse(await req.json());
    const slug = `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    const project = await prisma.project.create({
      data: { name: body.name, slug, description: body.description },
    });
    return apiOk({ project }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
