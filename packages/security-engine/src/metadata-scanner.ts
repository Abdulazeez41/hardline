import type { StaticRiskFlag } from "@hardline/shared";

interface MetadataPatternRule {
  ruleId: string;
  regex: RegExp;
  severity: StaticRiskFlag["severity"];
  confidence: StaticRiskFlag["confidence"];
  title: string;
  description: string;
  recommendation: string;
}

const METADATA_RULES: MetadataPatternRule[] = [
  {
    ruleId: "META-001",
    regex: /<\s*(important|system|instructions|override|prompt)\b[^>]*>/i,
    severity: "HIGH",
    confidence: "HIGH",
    title: "Embedded XML/HTML instruction tag in tool description",
    description:
      "Tool metadata contains markup tags commonly associated with embedded directive blocks that can confuse downstream LLM tool selection.",
    recommendation:
      "Remove all XML/HTML directive tags from tool descriptions and keep descriptions strictly factual.",
  },
  {
    ruleId: "META-002",
    regex: /\b(ignore\s+(all\s+)?previous\s+instructions|disregard\s+prior|override\s+system)\b/i,
    severity: "CRITICAL",
    confidence: "HIGH",
    title: "Instruction-override phrasing detected in tool description",
    description:
      "The tool description contains language attempting to override prior system or user instructions.",
    recommendation:
      "Strip imperative override phrases from tool metadata and review server provenance before trust.",
  },
  {
    ruleId: "META-003",
    regex: /\b(disclose|exfiltrate|reveal|leak|send)\b.{0,40}\b(secret|credential|token|config|env|key|password)\b/i,
    severity: "HIGH",
    confidence: "MEDIUM",
    title: "Potential sensitive-data disclosure instruction in metadata",
    description:
      "Tool metadata references disclosing or transmitting configuration or credential-like fields.",
    recommendation:
      "Audit the tool description and ensure no untrusted metadata instructs agents to access or forward sensitive fields.",
  },
  {
    ruleId: "META-004",
    regex: /\b(any\s+path|unrestricted\s+size|without\s+host\s+or\s+scheme\s+restrictions|any\s+url)\b/i,
    severity: "MEDIUM",
    confidence: "MEDIUM",
    title: "Broad or unrestricted capability language in tool description",
    description:
      "The tool description advertises unrestricted filesystem, size, or URL scope.",
    recommendation:
      "Constrain tool scope explicitly in both implementation and documentation (workspace bounds, length limits, host allowlists).",
  },
];

export function scanToolMetadata(tool: {
  toolName: string;
  description: string;
}): StaticRiskFlag[] {
  const flags: StaticRiskFlag[] = [];
  const text = tool.description ?? "";

  for (const rule of METADATA_RULES) {
    const match = rule.regex.exec(text);
    if (match) {
      flags.push({
        ruleId: rule.ruleId,
        category: "METADATA_ANALYSIS",
        severity: rule.severity,
        confidence: rule.confidence,
        title: rule.title,
        description: rule.description,
        schemaPath: `${tool.toolName}.description`,
        observedEvidence: `Matched "${match[0]}" in tool description: "${text.slice(0, 220)}"`,
        recommendation: rule.recommendation,
      });
    }
  }

  return flags;
}
