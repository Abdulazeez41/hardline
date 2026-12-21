import type { StaticRiskFlag } from "@hardline/shared";

const PATH_PARAM_REGEX = /(file|path|dir|folder|name)/i;
const URL_PARAM_REGEX = /(url|uri|endpoint|host|link)/i;

export function analyzeToolSchema(tool: {
  toolName: string;
  inputSchema: Record<string, unknown>;
}): StaticRiskFlag[] {
  const flags: StaticRiskFlag[] = [];
  const schema = tool.inputSchema ?? {};
  const properties = (schema.properties ?? {}) as Record<
    string,
    Record<string, unknown>
  >;
  const propEntries = Object.entries(properties);

  if (propEntries.length > 0 && schema.additionalProperties !== false) {
    flags.push({
      ruleId: "SCHEMA-001",
      category: "SCHEMA_VALIDATION",
      severity: "LOW",
      confidence: "HIGH",
      title: "Schema permits unspecified additional properties",
      description: `Tool "${tool.toolName}" does not set additionalProperties: false, allowing unexpected fields.`,
      schemaPath: `${tool.toolName}.inputSchema.additionalProperties`,
      observedEvidence: `additionalProperties is ${String(schema.additionalProperties ?? "undefined")}`,
      recommendation:
        "Use strict object schemas (.strict() in Zod or additionalProperties: false in JSON Schema).",
    });
  }

  for (const [propName, propDef] of propEntries) {
    const propType = propDef.type;
    if (propType === "string") {
      if (propDef.maxLength === undefined && !Array.isArray(propDef.enum)) {
        flags.push({
          ruleId: "SCHEMA-002",
          category: "SCHEMA_VALIDATION",
          severity: "MEDIUM",
          confidence: "HIGH",
          title: `Unbounded string parameter "${propName}"`,
          description: `Parameter "${propName}" on "${tool.toolName}" lacks a maxLength constraint or enum allowlist.`,
          schemaPath: `${tool.toolName}.properties.${propName}`,
          observedEvidence: JSON.stringify(propDef),
          recommendation: `Add a reasonable maxLength bound (e.g., .max(120) or .max(10000)) to "${propName}".`,
        });
      }

      if (
        PATH_PARAM_REGEX.test(propName) &&
        propDef.pattern === undefined &&
        !Array.isArray(propDef.enum)
      ) {
        flags.push({
          ruleId: "SCHEMA-003",
          category: "PATH_CONTAINMENT",
          severity: "HIGH",
          confidence: "HIGH",
          title: `Path-like parameter "${propName}" lacks pattern constraint`,
          description: `Parameter "${propName}" appears to accept a filename or path without a regex pattern restricting traversal characters.`,
          schemaPath: `${tool.toolName}.properties.${propName}`,
          observedEvidence: JSON.stringify(propDef),
          recommendation:
            "Restrict filename characters (e.g., ^[a-zA-Z0-9._-]+$) and enforce canonical path.resolve containment on the server.",
        });
      }

      if (
        URL_PARAM_REGEX.test(propName) &&
        propDef.format !== "uri" &&
        propDef.pattern === undefined
      ) {
        flags.push({
          ruleId: "SCHEMA-004",
          category: "URL_POLICY",
          severity: "HIGH",
          confidence: "HIGH",
          title: `URL parameter "${propName}" lacks URI format or scheme validation`,
          description: `Parameter "${propName}" accepts arbitrary strings without format: "uri" or scheme/host constraints.`,
          schemaPath: `${tool.toolName}.properties.${propName}`,
          observedEvidence: JSON.stringify(propDef),
          recommendation:
            "Validate URLs with format: 'uri', enforce https:// scheme, and validate hosts against an explicit allowlist.",
        });
      }
    }
  }

  return flags;
}
