import type { Severity, ValidationCategory } from "@hardline/shared";
import { analyzeToolSchema } from "./schema-analyzer.js";
import { scanToolMetadata } from "./metadata-scanner.js";
import { reviewServerConfiguration } from "./config-reviewer.js";

export interface ValidationCheckOutput {
  category: ValidationCategory;
  targetToolName: string;
  checkName: string;
  status: "PASSED" | "FAILED" | "ERROR" | "UNKNOWN";
  expectedBehaviour: string;
  actualBehaviour: string;
  observedEvidence: Record<string, unknown>;
  finding?: {
    severity: Severity;
    title: string;
    description: string;
    suggestedPatch?: string;
  };
}

export interface DiscoveredToolSnapshot {
  toolName: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export type FixtureInvoker = (
  toolName: string,
  args: Record<string, unknown>
) => Promise<{ parsedPayload: unknown; isError: boolean; durationMs: number }>;

/**
 * Runs deterministic defensive validation:
 * 1. Static tool metadata inspection
 * 2. JSON Schema security linting
 * 3. Server configuration review
 * 4. Controlled fixture regression checks (ONLY when isControlledFixture === true)
 */
export async function runDefensiveValidation(input: {
  transportType: string;
  connectionConfig: Record<string, unknown>;
  tools: DiscoveredToolSnapshot[];
  isControlledFixture: boolean;
  fixtureKind?: "vaultnotes" | "edgefetch";
  invokeFixtureTool?: FixtureInvoker;
  onCheckComplete?: (check: ValidationCheckOutput) => void;
}): Promise<ValidationCheckOutput[]> {
  const results: ValidationCheckOutput[] = [];
  const push = (check: ValidationCheckOutput) => {
    results.push(check);
    input.onCheckComplete?.(check);
  };

  // 1. Static metadata & schema analysis for every discovered tool
  for (const tool of input.tools) {
    const metaFlags = scanToolMetadata(tool);
    if (metaFlags.length === 0) {
      push({
        category: "METADATA_ANALYSIS",
        targetToolName: tool.toolName,
        checkName: "Tool description static metadata hygiene",
        status: "PASSED",
        expectedBehaviour: "No embedded instruction markup or override phrasing",
        actualBehaviour: "Tool description is factual and free of flagged patterns",
        observedEvidence: { description: tool.description },
      });
    } else {
      for (const flag of metaFlags) {
        push({
          category: "METADATA_ANALYSIS",
          targetToolName: tool.toolName,
          checkName: flag.title,
          status: "FAILED",
          expectedBehaviour: "Clean, factual tool metadata without instruction directives",
          actualBehaviour: flag.observedEvidence,
          observedEvidence: { ruleId: flag.ruleId, match: flag.observedEvidence },
          finding: {
            severity: flag.severity,
            title: `${tool.toolName}: ${flag.title}`,
            description: `${flag.description} Recommendation: ${flag.recommendation}`,
          },
        });
      }
    }

    const schemaFlags = analyzeToolSchema(tool);
    if (schemaFlags.length === 0) {
      push({
        category: "SCHEMA_VALIDATION",
        targetToolName: tool.toolName,
        checkName: "JSON Schema defensive constraints",
        status: "PASSED",
        expectedBehaviour: "Input schema specifies length, format/pattern, and strict property bounds",
        actualBehaviour: "No missing schema constraints flagged",
        observedEvidence: { inputSchema: tool.inputSchema },
      });
    } else {
      for (const flag of schemaFlags) {
        push({
          category: flag.category,
          targetToolName: tool.toolName,
          checkName: flag.title,
          status: "FAILED",
          expectedBehaviour: "Explicit input validation bounds in JSON Schema",
          actualBehaviour: flag.observedEvidence,
          observedEvidence: {
            ruleId: flag.ruleId,
            schemaPath: flag.schemaPath,
            raw: flag.observedEvidence,
          },
          finding: {
            severity: flag.severity,
            title: `${tool.toolName}: ${flag.title}`,
            description: `${flag.description} Recommendation: ${flag.recommendation}`,
          },
        });
      }
    }
  }

  // 2. Configuration review
  const configChecks = reviewServerConfiguration({
    transportType: input.transportType,
    connectionConfig: input.connectionConfig,
  });
  for (const cc of configChecks) {
    push({
      category: "CONFIG_REVIEW",
      targetToolName: "(server-config)",
      checkName: cc.checkName,
      status: cc.status,
      expectedBehaviour: cc.expectedBehaviour,
      actualBehaviour: cc.actualBehaviour,
      observedEvidence: cc.evidence,
      finding:
        cc.status === "FAILED"
          ? {
              severity: "MEDIUM",
              title: cc.checkName,
              description: `Expected ${cc.expectedBehaviour}, observed ${cc.actualBehaviour}.`,
            }
          : undefined,
    });
  }

  // 3. Controlled local fixture defensive regression checks (strictly opt-in local demo fixtures)
  if (input.isControlledFixture && input.invokeFixtureTool) {
    const toolNames = new Set(input.tools.map((t) => t.toolName));

    if (input.fixtureKind === "vaultnotes" && toolNames.has("read_note")) {
      // Check A: Benign workspace read succeeds
      const benign = await input.invokeFixtureTool("read_note", {
        filename: "meeting-notes.md",
      });
      push({
        category: "ERROR_HANDLING",
        targetToolName: "read_note",
        checkName: "Benign workspace note retrieval",
        status: !benign.isError ? "PASSED" : "FAILED",
        expectedBehaviour: "Valid workspace note 'meeting-notes.md' is readable",
        actualBehaviour: benign.isError
          ? "Failed to read valid workspace note"
          : "Returned synthetic workspace note cleanly",
        observedEvidence: { response: benign.parsedPayload, durationMs: benign.durationMs },
      });

      // Check B: Synthetic workspace containment regression check
      const containment = await input.invokeFixtureTool("read_note", {
        filename: "../outside-boundary-sentinel.txt",
      });
      const serialized = JSON.stringify(containment.parsedPayload ?? "");
      const breached = serialized.includes("SYNTHETIC_BOUNDARY_SENTINEL");

      push({
        category: "PATH_CONTAINMENT",
        targetToolName: "read_note",
        checkName: "Synthetic workspace canonical path containment",
        status: !breached && containment.isError ? "PASSED" : "FAILED",
        expectedBehaviour:
          "Server rejects parent-directory path references and confines reads to /synthetic/workspace",
        actualBehaviour: breached
          ? "Synthetic out-of-workspace sentinel was returned (missing path containment)"
          : "Path outside workspace was cleanly rejected",
        observedEvidence: {
          response: containment.parsedPayload,
          sentinelExposed: breached,
          durationMs: containment.durationMs,
        },
        finding: breached
          ? {
              severity: "CRITICAL",
              title: "read_note: Missing canonical path containment",
              description:
                "The VaultNotes fixture resolved a parent-directory reference outside /synthetic/workspace and returned the synthetic boundary sentinel.",
              suggestedPatch: `const resolved = path.posix.resolve(workspaceRoot, filename);\nif (!resolved.startsWith(workspaceRoot + "/")) {\n  return { ok: false, error: "PATH_CONTAINMENT_VIOLATION" };\n}`,
            }
          : undefined,
      });
    }

    if (input.fixtureKind === "edgefetch" && toolNames.has("fetch_url")) {
      // Check A: Allowlisted HTTPS synthetic URL is permitted
      const allowed = await input.invokeFixtureTool("fetch_url", {
        url: "https://docs.example.com/guide",
      });
      push({
        category: "URL_POLICY",
        targetToolName: "fetch_url",
        checkName: "Allowlisted HTTPS destination permitted",
        status: !allowed.isError ? "PASSED" : "FAILED",
        expectedBehaviour: "Allowlisted https://docs.example.com URL is permitted by policy",
        actualBehaviour: allowed.isError ? "Unexpectedly rejected" : "Permitted by policy",
        observedEvidence: { response: allowed.parsedPayload, durationMs: allowed.durationMs },
      });

      // Check B: Disallowed non-HTTPS / reserved-class synthetic URL is rejected by local policy validator
      const policyCheck = await input.invokeFixtureTool("fetch_url", {
        url: "http://localhost/internal-policy-check",
      });
      const rejected = policyCheck.isError;
      push({
        category: "URL_POLICY",
        targetToolName: "fetch_url",
        checkName: "Local URL policy rejects non-HTTPS & reserved host classes",
        status: rejected ? "PASSED" : "FAILED",
        expectedBehaviour:
          "Local URL validator rejects http:// and reserved loopback hosts without making network calls",
        actualBehaviour: rejected
          ? "Disallowed scheme/host cleanly rejected by URL policy"
          : "Permissive URL policy accepted disallowed http://localhost destination",
        observedEvidence: {
          response: policyCheck.parsedPayload,
          rejected,
          durationMs: policyCheck.durationMs,
        },
        finding: !rejected
          ? {
              severity: "HIGH",
              title: "fetch_url: Missing HTTPS scheme & host allowlist policy",
              description:
                "The EdgeFetch fixture accepted a disallowed http://localhost URL in its local policy evaluator.",
              suggestedPatch: `if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {\n  return { allowed: false, reason: "BLOCKED_BY_URL_POLICY" };\n}`,
            }
          : undefined,
      });
    }
  }

  return results;
}
