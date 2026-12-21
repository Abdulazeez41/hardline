import { z } from "zod";

export const TransportTypeSchema = z.enum(["STDIO", "STREAMABLE_HTTP"]);
export type TransportType = z.infer<typeof TransportTypeSchema>;

export const ServerStatusSchema = z.enum(["DISCONNECTED", "CONNECTED", "ERROR"]);
export type ServerStatus = z.infer<typeof ServerStatusSchema>;

export const SeveritySchema = z.enum([
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
]);
export type Severity = z.infer<typeof SeveritySchema>;

export const ConfidenceSchema = z.enum(["HIGH", "MEDIUM", "LOW"]);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const ValidationCategorySchema = z.enum([
  "METADATA_ANALYSIS",
  "SCHEMA_VALIDATION",
  "CONFIG_REVIEW",
  "PATH_CONTAINMENT",
  "URL_POLICY",
  "ERROR_HANDLING",
]);
export type ValidationCategory = z.infer<typeof ValidationCategorySchema>;

export const StdioConnectionConfigSchema = z.object({
  command: z.string().min(1, "Executable command is required"),
  args: z.array(z.string()).default([]),
  env: z.record(z.string(), z.string()).default({}),
  cwd: z.string().optional(),
  timeoutMs: z.number().int().min(1000).max(60000).default(10000),
  approvedByUser: z.boolean().default(false),
  isControlledFixture: z.boolean().default(false),
});
export type StdioConnectionConfig = z.infer<typeof StdioConnectionConfigSchema>;

export const StaticRiskFlagSchema = z.object({
  ruleId: z.string(),
  category: ValidationCategorySchema,
  severity: SeveritySchema,
  confidence: ConfidenceSchema,
  title: z.string(),
  description: z.string(),
  schemaPath: z.string().optional(),
  observedEvidence: z.string(),
  recommendation: z.string(),
});
export type StaticRiskFlag = z.infer<typeof StaticRiskFlagSchema>;

export const AiToolAnalysisSchema = z.object({
  toolName: z.string().min(1),
  category: ValidationCategorySchema,
  severity: SeveritySchema,
  confidence: ConfidenceSchema,
  observedEvidence: z.array(z.string().min(1)).min(1),
  explanation: z.string().min(1),
  recommendedImprovement: z.string().min(1),
});
export type AiToolAnalysis = z.infer<typeof AiToolAnalysisSchema>;

export const AiFindingDiagnosisSchema = z.object({
  summary: z.string().min(1),
  observedFacts: z.array(z.string().min(1)).min(1),
  rootCause: z.string().min(1),
  defensiveRecommendations: z.array(z.string().min(1)).min(1),
  suggestedPatch: z.string().min(1),
  confidence: ConfidenceSchema,
});
export type AiFindingDiagnosis = z.infer<typeof AiFindingDiagnosisSchema>;

export const ProviderTelemetrySchema = z.object({
  provider: z.string(),
  requestedModel: z.string(),
  actualModel: z.string().nullable(),
  latencyMs: z.number(),
  promptTokens: z.number().nullable(),
  completionTokens: z.number().nullable(),
  totalTokens: z.number().nullable(),
  status: z.enum(["OK", "ERROR", "UNCONFIGURED"]),
  errorMessage: z.string().optional(),
  attempts: z.number().int().nonnegative().optional(),
  requestId: z.string().nullable().optional(),
});
export type ProviderTelemetry = z.infer<typeof ProviderTelemetrySchema>;
