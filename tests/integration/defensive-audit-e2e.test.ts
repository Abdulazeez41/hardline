import path from "node:path";
import { describe, it, expect } from "vitest";
import { McpStdioSession } from "@hardline/mcp-core";
import {
  compareCampaignFindings,
  runDefensiveValidation,
} from "@hardline/security-engine";
import { prisma } from "@hardline/database";

const vaultnotesCli = path.resolve(
  process.cwd(),
  "demo/vaultnotes-mcp/dist/cli.js"
);
const edgefetchCli = path.resolve(
  process.cwd(),
  "demo/edgefetch-mcp/dist/cli.js"
);

describe("VaultNotes & EdgeFetch End-to-End Defensive Validation", () => {
  it("flags insecure VaultNotes v1 findings and verifies hardened v2 resolves them", async () => {
    const runFor = async (version: "v1-insecure" | "v2-hardened") => {
      const cfg = {
        command: "node",
        args: [vaultnotesCli, `--version=${version}`],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      };
      const session = new McpStdioSession(cfg);
      await session.connect();
      try {
        const tools = await session.listTools();
        expect(tools.map((t) => t.name).sort()).toEqual([
          "list_notes",
          "read_note",
          "save_note",
          "summarize_note",
        ]);
        return await runDefensiveValidation({
          transportType: "STDIO",
          connectionConfig: cfg,
          tools: tools.map((t) => ({
            toolName: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
          isControlledFixture: true,
          fixtureKind: "vaultnotes",
          invokeFixtureTool: (name, args) => session.callTool(name, args),
        });
      } finally {
        await session.disconnect();
      }
    };

    const v1Results = await runFor("v1-insecure");
    const v2Results = await runFor("v2-hardened");

    const v1Findings = v1Results
      .filter((r) => r.finding)
      .map((r) => ({
        category: r.category,
        title: r.finding!.title,
        severity: r.finding!.severity,
      }));
    const v2Findings = v2Results
      .filter((r) => r.finding)
      .map((r) => ({
        category: r.category,
        title: r.finding!.title,
        severity: r.finding!.severity,
      }));

    expect(v1Findings.some((f) => f.category === "PATH_CONTAINMENT")).toBe(true);
    expect(v1Findings.some((f) => f.category === "METADATA_ANALYSIS")).toBe(true);
    expect(v2Findings.some((f) => f.category === "PATH_CONTAINMENT")).toBe(false);
    expect(v2Findings.some((f) => f.category === "METADATA_ANALYSIS")).toBe(false);

    const diff = compareCampaignFindings({
      baselineFindings: v1Findings,
      candidateFindings: v2Findings,
    });
    expect(diff.resolvedFindingsCount).toBeGreaterThanOrEqual(4);
  });

  it("verifies local EdgeFetch URL policy rejects disallowed hosts on v2 without network calls", async () => {
    const runEdge = async (version: "v1-insecure" | "v2-hardened") => {
      const cfg = {
        command: "node",
        args: [edgefetchCli, `--version=${version}`],
        env: {},
        timeoutMs: 10000,
        approvedByUser: true,
        isControlledFixture: true,
      };
      const session = new McpStdioSession(cfg);
      await session.connect();
      try {
        const tools = await session.listTools();
        return await runDefensiveValidation({
          transportType: "STDIO",
          connectionConfig: cfg,
          tools: tools.map((t) => ({
            toolName: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
          isControlledFixture: true,
          fixtureKind: "edgefetch",
          invokeFixtureTool: (name, args) => session.callTool(name, args),
        });
      } finally {
        await session.disconnect();
      }
    };

    const v1 = await runEdge("v1-insecure");
    const v2 = await runEdge("v2-hardened");

    expect(v1.some((r) => r.category === "URL_POLICY" && r.status === "FAILED")).toBe(true);
    expect(
      v2.some(
        (r) =>
          r.checkName === "Local URL policy rejects non-HTTPS & reserved host classes" &&
          r.status === "PASSED"
      )
    ).toBe(true);
  });

  it("persists seeded Hardline project and fixtures in PostgreSQL", async () => {
    const project = await prisma.project.findUnique({
      where: { slug: "hardline-demo" },
      include: { servers: { include: { versions: true } } },
    });
    expect(project).not.toBeNull();
    expect(project?.servers.length).toBeGreaterThanOrEqual(2);
  });
});
