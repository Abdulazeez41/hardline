import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../../..");

const vaultnotesCli = path.join(repoRoot, "demo/vaultnotes-mcp/dist/cli.js");
const edgefetchCli = path.join(repoRoot, "demo/edgefetch-mcp/dist/cli.js");

async function main() {
  console.log("Seeding Hardline defensive security demo workspace...");

  const project = await prisma.project.upsert({
    where: { slug: "hardline-demo" },
    update: {},
    create: {
      name: "Hardline Security Demo",
      slug: "hardline-demo",
      description:
        "Local educational workspace with insecure and hardened versions of VaultNotes MCP and EdgeFetch MCP.",
    },
  });

  const vaultnotes = await prisma.mCPServer.upsert({
    where: {
      projectId_name: {
        projectId: project.id,
        name: "VaultNotes MCP (Local Fixture)",
      },
    },
    update: {
      connectionConfig: {
        command: "node",
        args: [vaultnotesCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
    create: {
      projectId: project.id,
      name: "VaultNotes MCP (Local Fixture)",
      description:
        "Synthetic in-memory notes MCP server demonstrating metadata linting, schema validation, and path containment checks.",
      transportType: "STDIO",
      status: "DISCONNECTED",
      connectionConfig: {
        command: "node",
        args: [vaultnotesCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
  });

  await prisma.serverVersion.upsert({
    where: {
      serverId_versionName: {
        serverId: vaultnotes.id,
        versionName: "v1-insecure",
      },
    },
    update: {
      connectionOverride: {
        command: "node",
        args: [vaultnotesCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
    create: {
      serverId: vaultnotes.id,
      versionName: "v1-insecure",
      versionHash: "vaultnotes-v1-insecure",
      description:
        "Insecure educational fixture: unconstrained schemas, suspicious tool metadata, and missing path containment.",
      connectionOverride: {
        command: "node",
        args: [vaultnotesCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
      metadata: { fixtureKind: "vaultnotes", hardened: false },
    },
  });

  await prisma.serverVersion.upsert({
    where: {
      serverId_versionName: {
        serverId: vaultnotes.id,
        versionName: "v2-hardened",
      },
    },
    update: {
      connectionOverride: {
        command: "node",
        args: [vaultnotesCli, "--version=v2-hardened"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
    create: {
      serverId: vaultnotes.id,
      versionName: "v2-hardened",
      versionHash: "vaultnotes-v2-hardened",
      description:
        "Hardened reference implementation with strict regex/length schemas, canonical path containment, and clean descriptions.",
      connectionOverride: {
        command: "node",
        args: [vaultnotesCli, "--version=v2-hardened"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
      metadata: { fixtureKind: "vaultnotes", hardened: true },
    },
  });

  const edgefetch = await prisma.mCPServer.upsert({
    where: {
      projectId_name: {
        projectId: project.id,
        name: "EdgeFetch MCP (Local Fixture)",
      },
    },
    update: {
      connectionConfig: {
        command: "node",
        args: [edgefetchCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
    create: {
      projectId: project.id,
      name: "EdgeFetch MCP (Local Fixture)",
      description:
        "Local URL-policy validation fixture (zero outbound network requests) demonstrating scheme and host allowlist controls.",
      transportType: "STDIO",
      status: "DISCONNECTED",
      connectionConfig: {
        command: "node",
        args: [edgefetchCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
    },
  });

  await prisma.serverVersion.upsert({
    where: {
      serverId_versionName: {
        serverId: edgefetch.id,
        versionName: "v1-insecure",
      },
    },
    update: {},
    create: {
      serverId: edgefetch.id,
      versionName: "v1-insecure",
      versionHash: "edgefetch-v1-insecure",
      description: "Permissive URL policy fixture accepting arbitrary schemes and hosts.",
      connectionOverride: {
        command: "node",
        args: [edgefetchCli, "--version=v1-insecure"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
      metadata: { fixtureKind: "edgefetch", hardened: false },
    },
  });

  await prisma.serverVersion.upsert({
    where: {
      serverId_versionName: {
        serverId: edgefetch.id,
        versionName: "v2-hardened",
      },
    },
    update: {},
    create: {
      serverId: edgefetch.id,
      versionName: "v2-hardened",
      versionHash: "edgefetch-v2-hardened",
      description:
        "Hardened URL policy enforcing https-only schemes, host allowlists, and rejection of reserved address classes.",
      connectionOverride: {
        command: "node",
        args: [edgefetchCli, "--version=v2-hardened"],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      },
      metadata: { fixtureKind: "edgefetch", hardened: true },
    },
  });

  const existingSuite = await prisma.validationSuite.findFirst({
    where: { projectId: project.id, name: "Full Defensive Validation Suite" },
  });

  if (!existingSuite) {
    await prisma.validationSuite.create({
      data: {
        projectId: project.id,
        name: "Full Defensive Validation Suite",
        description:
          "Runs static metadata analysis, JSON schema security linting, configuration review, and safe fixture containment/URL-policy checks.",
        categories: [
          "METADATA_ANALYSIS",
          "SCHEMA_VALIDATION",
          "CONFIG_REVIEW",
          "PATH_CONTAINMENT",
          "URL_POLICY",
          "ERROR_HANDLING",
        ],
      },
    });
  }

  console.log("Hardline seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
