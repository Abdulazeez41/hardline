import type { StaticRiskFlag } from "@hardline/shared";

export interface ConfigReviewItem {
  checkName: string;
  status: "PASSED" | "FAILED" | "UNKNOWN";
  expectedBehaviour: string;
  actualBehaviour: string;
  evidence: Record<string, unknown>;
}

export function reviewServerConfiguration(input: {
  transportType: string;
  connectionConfig: Record<string, unknown>;
}): ConfigReviewItem[] {
  const items: ConfigReviewItem[] = [];
  const cfg = input.connectionConfig ?? {};

  const timeoutMs = Number(cfg.timeoutMs ?? 0);
  items.push({
    checkName: "Execution timeout configured within safe bounds",
    status: timeoutMs >= 1000 && timeoutMs <= 60000 ? "PASSED" : "FAILED",
    expectedBehaviour: "timeoutMs between 1,000ms and 60,000ms",
    actualBehaviour: timeoutMs ? `timeoutMs=${timeoutMs}ms` : "timeoutMs not configured",
    evidence: { timeoutMs },
  });

  const approved = Boolean(cfg.approvedByUser);
  items.push({
    checkName: "Explicit user approval recorded for local executable",
    status: approved ? "PASSED" : "FAILED",
    expectedBehaviour: "approvedByUser === true",
    actualBehaviour: `approvedByUser=${String(approved)}`,
    evidence: { approvedByUser: approved },
  });

  items.push({
    checkName: "External authentication & audit logging policy",
    status: "UNKNOWN",
    expectedBehaviour: "Explicit authentication and audit configuration declared",
    actualBehaviour:
      "Cannot be verified solely from local STDIO launch parameters; marked UNKNOWN rather than assumed secure.",
    evidence: { transportType: input.transportType },
  });

  return items;
}

export function compareCampaignFindings(input: {
  baselineFindings: Array<{ category: string; title: string; severity: string }>;
  candidateFindings: Array<{ category: string; title: string; severity: string }>;
}) {
  const keyOf = (f: { category: string; title: string }) =>
    `${f.category}::${f.title}`;

  const baseMap = new Map(input.baselineFindings.map((f) => [keyOf(f), f]));
  const candMap = new Map(input.candidateFindings.map((f) => [keyOf(f), f]));

  const resolved: Array<{ category: string; title: string; severity: string }> = [];
  const remaining: Array<{ category: string; title: string; severity: string }> = [];
  const added: Array<{ category: string; title: string; severity: string }> = [];

  for (const [k, f] of baseMap.entries()) {
    if (candMap.has(k)) remaining.push(f);
    else resolved.push(f);
  }
  for (const [k, f] of candMap.entries()) {
    if (!baseMap.has(k)) added.push(f);
  }

  return {
    resolvedFindingsCount: resolved.length,
    remainingFindingsCount: remaining.length,
    newFindingsCount: added.length,
    resolved,
    remaining,
    added,
  };
}

export function analyzeToolSurface(tool: {
  toolName: string;
  description: string;
  inputSchema: Record<string, unknown>;
}): StaticRiskFlag[] {
  return [];
}
