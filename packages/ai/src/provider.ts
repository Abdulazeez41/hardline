import type { ZodType, ZodTypeDef } from "zod";
import { redactSecrets, type ProviderTelemetry } from "@hardline/shared";

const DEFAULT_BASE_URL = "https://api.fireworks.ai/inference/v1";
const DEFAULT_ANALYSIS_MODEL = "accounts/fireworks/models/deepseek-v4p1-flash-1214";
const DEFAULT_TIMEOUT_MS = 45_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_BASE_DELAY_MS = 300;
const DEFAULT_MAX_OUTPUT_TOKENS = 1500;
const MAX_RETRY_DELAY_MS = 5_000;
const CHAT_COMPLETIONS_PATH = "/chat/completions";
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const TRUSTED_PROVIDER_HOSTS = new Set(["api.fireworks.ai"]);
const TRUSTED_PROVIDER_HOST_SUFFIX = ".api.fireworks.ai";

export type AiErrorCategory =
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "BILLING_OR_ENTITLEMENT"
  | "NOT_FOUND"
  | "RATE_LIMIT"
  | "PROVIDER"
  | "TIMEOUT"
  | "NETWORK"
  | "INVALID_RESPONSE"
  | "CONFIGURATION";

export type AiProviderErrorCode =
  | "AUTHENTICATION_FAILED"
  | "AUTHORIZATION_FAILED"
  | "BILLING_OR_ENTITLEMENT_RESTRICTED"
  | "MODEL_NOT_FOUND"
  | "ENDPOINT_NOT_FOUND"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "PROVIDER_SERVER_ERROR"
  | "PROVIDER_REQUEST_ERROR"
  | "PROVIDER_ERROR"
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "INVALID_PROVIDER_RESPONSE"
  | "INVALID_MODEL_OUTPUT"
  | "EMPTY_COMPLETION"
  | "CONFIGURATION_ERROR";

export type AiOutputValidationErrorCode =
  | "INVALID_PROVIDER_RESPONSE"
  | "INVALID_MODEL_OUTPUT"
  | "EMPTY_COMPLETION";

export class AiConfigurationError extends Error {
  public readonly telemetry?: ProviderTelemetry;
  public readonly code = "CONFIGURATION_ERROR" as const;
  public readonly category = "CONFIGURATION" as const;

  constructor(message: string, telemetry?: ProviderTelemetry) {
    super(message);
    this.name = "AiConfigurationError";
    this.telemetry = telemetry;
  }
}

export class AiProviderError extends Error {
  public readonly statusCode?: number;
  public readonly telemetry?: ProviderTelemetry;
  public readonly code: AiProviderErrorCode;
  public readonly category: AiErrorCategory;

  constructor(
    message: string,
    statusCode?: number,
    telemetry?: ProviderTelemetry,
    code: AiProviderErrorCode = "PROVIDER_ERROR",
    category: AiErrorCategory = "PROVIDER"
  ) {
    super(message);
    this.name = "AiProviderError";
    this.statusCode = statusCode;
    this.telemetry = telemetry;
    this.code = code;
    this.category = category;
  }
}

export class AiOutputValidationError extends Error {
  public readonly telemetry?: ProviderTelemetry;
  public readonly code: AiOutputValidationErrorCode;
  public readonly category = "INVALID_RESPONSE" as const;

  constructor(
    message: string,
    telemetry?: ProviderTelemetry,
    code: AiOutputValidationErrorCode = "INVALID_PROVIDER_RESPONSE"
  ) {
    super(message);
    this.name = "AiOutputValidationError";
    this.telemetry = telemetry;
    this.code = code;
  }
}

export interface StructuredCompletionRequest<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface StructuredCompletionResult<T> {
  data: T;
  telemetry: ProviderTelemetry;
}

export interface AiProvider {
  readonly providerName: string;
  readonly analysisModel: string;
  readonly judgeModel: string;
  isConfigured(): boolean;
  completeStructured<T>(
    req: StructuredCompletionRequest<T>
  ): Promise<StructuredCompletionResult<T>>;
}

export type TelemetryReporter = (
  telemetry: ProviderTelemetry
) => void | Promise<void>;

export interface FireworksProviderConfig {
  apiKey?: string;
  baseUrl?: string;
  analysisModel?: string;
  judgeModel?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  maxOutputTokens?: number;
  onTelemetry?: TelemetryReporter;
}

interface FireworksResponseEnvelope {
  content: string;
  actualModel: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  finishReason: string | null;
}

interface HttpErrorClassification {
  code: AiProviderErrorCode;
  category: AiErrorCategory;
  message: string;
  retryable: boolean;
}

function firstNonEmpty(
  ...values: Array<string | undefined>
): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

function readInteger(
  raw: string | number | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const value =
    typeof raw === "number"
      ? raw
      : raw !== undefined && raw.trim() !== ""
        ? Number(raw)
        : Number.NaN;
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function readTokenCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : null;
}

function validateProviderBaseUrl(raw: string): {
  baseUrl?: string;
  error?: string;
} {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { error: "FIREWORKS_BASE_URL must be a valid absolute URL." };
  }

  if (url.username || url.password) {
    return {
      error: "FIREWORKS_BASE_URL must not contain embedded credentials.",
    };
  }
  if (url.search || url.hash) {
    return {
      error:
        "FIREWORKS_BASE_URL must not contain query parameters or fragments.",
    };
  }

  const hostname = url.hostname.toLowerCase();
  const loopback = LOOPBACK_HOSTS.has(hostname);
  if (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) {
    return {
      error:
        "FIREWORKS_BASE_URL must use HTTPS (HTTP is allowed only for loopback test hosts).",
    };
  }

  if (!loopback) {
    const trusted =
      TRUSTED_PROVIDER_HOSTS.has(hostname) ||
      hostname.endsWith(TRUSTED_PROVIDER_HOST_SUFFIX);
    if (!trusted) {
      return {
        error: "FIREWORKS_BASE_URL must use an approved Fireworks API host.",
      };
    }
  }

  const normalizedPath = url.pathname.replace(/\/+$/, "");
  if (!loopback) {
    if (
      normalizedPath.endsWith("/responses") ||
      normalizedPath.endsWith("/chat/completions")
    ) {
      return {
        error:
          "FIREWORKS_BASE_URL must be a base URL, not a full inference endpoint.",
      };
    }
    if (normalizedPath !== "/inference/v1") {
      return {
        error: "FIREWORKS_BASE_URL must end with /inference/v1.",
      };
    }
  }

  return { baseUrl: `${url.protocol}//${url.host}${normalizedPath}` };
}

function validateModelId(
  raw: string,
  envName: string
): { model?: string; error?: string } {
  const model = raw.trim();
  if (!model) {
    return { error: `${envName} must not be empty.` };
  }
  if (model.length > 256) {
    return { error: `${envName} is too long.` };
  }
  if (/[\s\x00-\x1F\x7F]/.test(model)) {
    return { error: `${envName} contains invalid characters.` };
  }
  return { model };
}

function repairJsonControlCharacters(input: string): string {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (!inString) {
      if (ch === '"') inString = true;
      output += ch;
      continue;
    }

    if (escaped) {
      output += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      output += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      output += ch;
      inString = false;
      continue;
    }
    if (ch === "\n") {
      output += "\\n";
      continue;
    }
    if (ch === "\r") {
      output += "\\r";
      continue;
    }
    if (ch === "\t") {
      output += "\\t";
      continue;
    }
    if (ch.charCodeAt(0) < 0x20) {
      output += `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`;
      continue;
    }
    output += ch;
  }

  return output;
}

function removeTrailingCommas(input: string): string {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (inString) {
      if (escaped) {
        output += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        output += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') inString = false;
      output += ch;
      continue;
    }

    if (ch === '"') {
      inString = true;
      output += ch;
      continue;
    }
    if (ch === ",") {
      let next = i + 1;
      while (next < input.length && /\s/.test(input[next]!)) next += 1;
      if (input[next] === "}" || input[next] === "]") continue;
    }
    output += ch;
  }

  return output;
}

function tryParseJsonCandidate(candidate: string): unknown | undefined {
  const trimmed = candidate.trim();
  if (!trimmed) return undefined;

  try {
    return JSON.parse(trimmed);
  } catch {
    // Fall through to safe repairs for common model formatting issues.
  }

  const repaired = removeTrailingCommas(
    repairJsonControlCharacters(trimmed)
  );
  if (repaired === trimmed) return undefined;

  try {
    return JSON.parse(repaired);
  } catch {
    return undefined;
  }
}

function extractBalancedJsonCandidates(input: string): string[] {
  const candidates: string[] = [];

  for (let start = 0; start < input.length; start += 1) {
    if (input[start] !== "{") continue;

    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < input.length; i += 1) {
      const ch = input[i]!;
      if (inString) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          continue;
        }
        if (ch === '"') inString = false;
        continue;
      }

      if (ch === '"') {
        inString = true;
        continue;
      }
      if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          candidates.push(input.slice(start, i + 1));
          break;
        }
      }
    }
  }

  return candidates;
}

function parseJsonBody(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("Empty JSON content");

  const direct = tryParseJsonCandidate(trimmed);
  if (direct !== undefined) return direct;

  // Some OpenAI-compatible models wrap JSON in a Markdown fence, possibly
  // with surrounding prose.
  const fencePattern = /```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```/g;
  for (const match of trimmed.matchAll(fencePattern)) {
    const parsed = tryParseJsonCandidate(match[1] ?? "");
    if (parsed !== undefined) return parsed;
  }

  // Extract balanced object candidates so prose or multiple objects do not
  // prevent parsing the actual response.
  for (const candidate of extractBalancedJsonCandidates(trimmed)) {
    const parsed = tryParseJsonCandidate(candidate);
    if (parsed !== undefined) return parsed;
  }

  throw new Error("No JSON object found");
}

function parseFireworksPayload(payload: unknown): FireworksResponseEnvelope {
  if (!payload || typeof payload !== "object") {
    throw new Error("Malformed provider response envelope");
  }

  const root = payload as Record<string, unknown>;
  const choices = Array.isArray(root.choices) ? root.choices : [];
  const firstChoice =
    choices[0] && typeof choices[0] === "object"
      ? (choices[0] as Record<string, unknown>)
      : undefined;
  const message =
    firstChoice?.message && typeof firstChoice.message === "object"
      ? (firstChoice.message as Record<string, unknown>)
      : undefined;
  const usage =
    root.usage && typeof root.usage === "object"
      ? (root.usage as Record<string, unknown>)
      : undefined;

  return {
    content: typeof message?.content === "string" ? message.content : "",
    actualModel:
      typeof root.model === "string" && root.model.trim() ? root.model : null,
    promptTokens: readTokenCount(usage?.prompt_tokens),
    completionTokens: readTokenCount(usage?.completion_tokens),
    totalTokens: readTokenCount(usage?.total_tokens),
    finishReason:
      typeof firstChoice?.finish_reason === "string"
        ? firstChoice.finish_reason
        : null,
  };
}

function classifyProviderHttpError(
  status: number,
  safeBody: string
): HttpErrorClassification {
  const lowerBody = safeBody.toLowerCase();

  if (status === 401) {
    return {
      code: "AUTHENTICATION_FAILED",
      category: "AUTHENTICATION",
      message:
        "Provider authentication failed (401). Verify the configured provider credential.",
      retryable: false,
    };
  }
  if (status === 403) {
    return {
      code: "AUTHORIZATION_FAILED",
      category: "AUTHORIZATION",
      message:
        "Provider authorization failed (403). The configured credential lacks permission for this request.",
      retryable: false,
    };
  }
  if (status === 402) {
    return {
      code: "BILLING_OR_ENTITLEMENT_RESTRICTED",
      category: "BILLING_OR_ENTITLEMENT",
      message:
        "Provider rejected the request with 402 (billing or entitlement restriction). Verify the account, plan, or entitlement associated with the configured credential.",
      retryable: false,
    };
  }
  if (status === 404) {
    if (/\bmodel\b/.test(lowerBody)) {
      return {
        code: "MODEL_NOT_FOUND",
        category: "NOT_FOUND",
        message:
          "Configured provider model was not found (404). Verify the configured model.",
        retryable: false,
      };
    }
    if (/\b(endpoint|route|path|url)\b/.test(lowerBody)) {
      return {
        code: "ENDPOINT_NOT_FOUND",
        category: "NOT_FOUND",
        message:
          "Provider endpoint was not found (404). Verify the configured provider base URL.",
        retryable: false,
      };
    }
    return {
      code: "NOT_FOUND",
      category: "NOT_FOUND",
      message:
        "Provider model or endpoint was not found (404). Verify the configured model and base URL.",
      retryable: false,
    };
  }
  if (status === 429) {
    return {
      code: "RATE_LIMITED",
      category: "RATE_LIMIT",
      message: "Provider rate limit exceeded (429). Retry later.",
      retryable: true,
    };
  }
  if (status === 408) {
    return {
      code: "TIMEOUT",
      category: "TIMEOUT",
      message: "Provider request timed out (408).",
      retryable: true,
    };
  }
  if (status >= 500 && status <= 599) {
    return {
      code: "PROVIDER_SERVER_ERROR",
      category: "PROVIDER",
      message: `Provider server error (${status}). Retry later if the problem persists.`,
      retryable: RETRYABLE_STATUS_CODES.has(status),
    };
  }
  if (status >= 400 && status <= 499) {
    return {
      code: "PROVIDER_REQUEST_ERROR",
      category: "PROVIDER",
      message: `Provider rejected the request (${status}). Verify the request and provider configuration.`,
      retryable: false,
    };
  }
  return {
    code: "PROVIDER_ERROR",
    category: "PROVIDER",
    message: `Provider request failed (${status}).`,
    retryable: false,
  };
}

export class FireworksAiProvider implements AiProvider {
  public readonly providerName = "fireworks";
  public readonly analysisModel: string;
  public readonly judgeModel: string;
  public readonly baseUrl: string;
  public readonly timeoutMs: number;
  public readonly maxRetries: number;
  public readonly maxOutputTokens: number;
  public readonly configurationError?: string;

  private readonly apiKey: string;
  private readonly retryBaseDelayMs: number;
  private readonly onTelemetry?: TelemetryReporter;

  constructor(config?: FireworksProviderConfig) {
    this.apiKey = (config?.apiKey ?? process.env.FIREWORKS_API_KEY ?? "").trim();

    const rawBaseUrl =
      firstNonEmpty(
        config?.baseUrl,
        process.env.FIREWORKS_BASE_URL,
        DEFAULT_BASE_URL
      ) ?? DEFAULT_BASE_URL;
    const baseUrlValidation = validateProviderBaseUrl(rawBaseUrl);
    this.baseUrl = baseUrlValidation.baseUrl ?? "";

    const requestedAnalysisModel =
      firstNonEmpty(
        config?.analysisModel,
        process.env.FIREWORKS_ANALYSIS_MODEL,
        DEFAULT_ANALYSIS_MODEL
      ) ?? DEFAULT_ANALYSIS_MODEL;
    const analysisValidation = validateModelId(
      requestedAnalysisModel,
      "FIREWORKS_ANALYSIS_MODEL"
    );
    this.analysisModel = analysisValidation.model ?? requestedAnalysisModel.trim();

    const requestedJudgeModel =
      firstNonEmpty(
        config?.judgeModel,
        process.env.FIREWORKS_JUDGE_MODEL,
        "auto"
      ) ?? "auto";
    let judgeValidationError: string | undefined;
    if (requestedJudgeModel.toLowerCase() === "auto") {
      this.judgeModel = this.analysisModel;
    } else {
      const judgeValidation = validateModelId(
        requestedJudgeModel,
        "FIREWORKS_JUDGE_MODEL"
      );
      judgeValidationError = judgeValidation.error;
      this.judgeModel = judgeValidation.model ?? requestedJudgeModel.trim();
    }

    const configurationErrors: string[] = [];
    if (!this.apiKey) {
      configurationErrors.push("FIREWORKS_API_KEY is not set.");
    }
    if (baseUrlValidation.error) {
      configurationErrors.push(baseUrlValidation.error);
    }
    if (analysisValidation.error) {
      configurationErrors.push(analysisValidation.error);
    }
    if (judgeValidationError) {
      configurationErrors.push(judgeValidationError);
    }
    this.configurationError =
      configurationErrors.length > 0
        ? configurationErrors.join(" ")
        : undefined;

    this.timeoutMs = readInteger(
      config?.timeoutMs ?? process.env.FIREWORKS_TIMEOUT_MS,
      DEFAULT_TIMEOUT_MS,
      1,
      300_000
    );
    this.maxRetries = readInteger(
      config?.maxRetries ?? process.env.FIREWORKS_MAX_RETRIES,
      DEFAULT_MAX_RETRIES,
      0,
      5
    );
    this.retryBaseDelayMs = readInteger(
      config?.retryBaseDelayMs,
      DEFAULT_RETRY_BASE_DELAY_MS,
      0,
      MAX_RETRY_DELAY_MS
    );
    this.maxOutputTokens = readInteger(
      config?.maxOutputTokens ?? process.env.FIREWORKS_MAX_OUTPUT_TOKENS,
      DEFAULT_MAX_OUTPUT_TOKENS,
      64,
      8_000
    );
    this.onTelemetry = config?.onTelemetry;
  }

  isConfigured(): boolean {
    return !this.configurationError;
  }

  async completeStructured<T>(
    req: StructuredCompletionRequest<T>
  ): Promise<StructuredCompletionResult<T>> {
    const requestedModel = req.model?.trim() || this.analysisModel;
    const startedAt = Date.now();

    if (!this.isConfigured()) {
      const message =
        this.configurationError ?? "Fireworks AI is not configured.";
      const telemetry = this.buildTelemetry({
        requestedModel,
        actualModel: null,
        latencyMs: 0,
        promptTokens: null,
        completionTokens: null,
        totalTokens: null,
        status: "UNCONFIGURED",
        errorMessage: message,
        attempts: 0,
        requestId: null,
      });
      await this.reportTelemetry(telemetry);
      throw new AiConfigurationError(message, telemetry);
    }

    const temperature =
      typeof req.temperature === "number" && Number.isFinite(req.temperature)
        ? Math.min(2, Math.max(0, req.temperature))
        : 0.1;
    const maxOutputTokens = readInteger(
      req.maxOutputTokens ?? this.maxOutputTokens,
      this.maxOutputTokens,
      64,
      8_000
    );
    const requestBody = JSON.stringify({
      model: requestedModel,
      temperature,
      max_tokens: maxOutputTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: req.systemPrompt },
        { role: "user", content: req.userPrompt },
      ],
    });

    let attempt = 0;

    while (attempt <= this.maxRetries) {
      attempt += 1;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        // Hardline uses the OpenAI-compatible Chat Completions API. The
        // `/responses` endpoint belongs to the Responses API used by
        // Nexus-routed Codex and is not the request shape used here.
        const res = await fetch(`${this.baseUrl}${CHAT_COMPLETIONS_PATH}`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
            "User-Agent": "hardline/0.1.0",
          },
          body: requestBody,
          signal: controller.signal,
        });

        const requestId =
          res.headers.get("x-request-id") ??
          res.headers.get("fireworks-request-id");

        if (!res.ok) {
          const rawError = await res.text().catch(() => "");
          const safeErrorBody = redactSecrets(rawError);
          const errorInfo = classifyProviderHttpError(res.status, safeErrorBody);

          if (errorInfo.retryable && attempt <= this.maxRetries) {
            await this.sleep(this.retryDelayMs(res, attempt));
            continue;
          }

          const telemetry = this.buildTelemetry({
            requestedModel,
            actualModel: null,
            latencyMs: Date.now() - startedAt,
            promptTokens: null,
            completionTokens: null,
            totalTokens: null,
            status: "ERROR",
            errorMessage: errorInfo.message,
            attempts: attempt,
            requestId,
          });
          await this.reportTelemetry(telemetry);
          throw new AiProviderError(
            errorInfo.message,
            res.status,
            telemetry,
            errorInfo.code,
            errorInfo.category
          );
        }

        let payload: unknown;
        try {
          payload = await res.json();
        } catch {
          const message =
            "Provider returned a malformed JSON response envelope.";
          const telemetry = this.buildTelemetry({
            requestedModel,
            actualModel: null,
            latencyMs: Date.now() - startedAt,
            promptTokens: null,
            completionTokens: null,
            totalTokens: null,
            status: "ERROR",
            errorMessage: message,
            attempts: attempt,
            requestId,
          });
          await this.reportTelemetry(telemetry);
          throw new AiOutputValidationError(
            message,
            telemetry,
            "INVALID_PROVIDER_RESPONSE"
          );
        }

        let envelope: FireworksResponseEnvelope;
        try {
          envelope = parseFireworksPayload(payload);
        } catch (validationError) {
          const message =
            validationError instanceof Error
              ? validationError.message
              : "Provider returned an invalid response envelope.";
          const telemetry = this.buildTelemetry({
            requestedModel,
            actualModel: null,
            latencyMs: Date.now() - startedAt,
            promptTokens: null,
            completionTokens: null,
            totalTokens: null,
            status: "ERROR",
            errorMessage: message,
            attempts: attempt,
            requestId,
          });
          await this.reportTelemetry(telemetry);
          throw new AiOutputValidationError(
            message,
            telemetry,
            "INVALID_PROVIDER_RESPONSE"
          );
        }

        const errorTelemetryBase = {
          requestedModel,
          actualModel: envelope.actualModel,
          latencyMs: Date.now() - startedAt,
          promptTokens: envelope.promptTokens,
          completionTokens: envelope.completionTokens,
          totalTokens: envelope.totalTokens,
          attempts: attempt,
          requestId,
        };

        if (!envelope.content) {
          const message =
            envelope.finishReason === "length"
              ? "Provider completion was truncated before returning JSON (finish_reason=length)."
              : "Provider returned an empty completion.";
          const telemetry = this.buildTelemetry({
            ...errorTelemetryBase,
            status: "ERROR",
            errorMessage: message,
          });
          await this.reportTelemetry(telemetry);
          throw new AiOutputValidationError(
            message,
            telemetry,
            "EMPTY_COMPLETION"
          );
        }

        let parsed: unknown;
        try {
          parsed = parseJsonBody(envelope.content);
        } catch {
          const message = "Provider returned malformed JSON content.";
          const telemetry = this.buildTelemetry({
            ...errorTelemetryBase,
            status: "ERROR",
            errorMessage: message,
          });
          await this.reportTelemetry(telemetry);
          throw new AiOutputValidationError(
            message,
            telemetry,
            "INVALID_MODEL_OUTPUT"
          );
        }

        const validated = req.schema.safeParse(parsed);
        if (!validated.success) {
          const message = `AI output failed Zod validation: ${validated.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; ")}`;
          const telemetry = this.buildTelemetry({
            ...errorTelemetryBase,
            status: "ERROR",
            errorMessage: message,
          });
          await this.reportTelemetry(telemetry);
          throw new AiOutputValidationError(
            message,
            telemetry,
            "INVALID_MODEL_OUTPUT"
          );
        }

        const telemetry = this.buildTelemetry({
          ...errorTelemetryBase,
          latencyMs: Date.now() - startedAt,
          status: "OK",
        });
        await this.reportTelemetry(telemetry);
        return { data: validated.data, telemetry };
      } catch (err) {
        if (
          err instanceof AiConfigurationError ||
          err instanceof AiProviderError ||
          err instanceof AiOutputValidationError
        ) {
          throw err;
        }

        const aborted =
          controller.signal.aborted ||
          (err instanceof Error &&
            (err.name === "AbortError" || err.name === "TimeoutError"));
        const message = aborted
          ? `Provider request timed out after ${this.timeoutMs}ms.`
          : "Provider request failed due to a network error.";
        const code: AiProviderErrorCode = aborted ? "TIMEOUT" : "NETWORK_ERROR";
        const category: AiErrorCategory = aborted ? "TIMEOUT" : "NETWORK";

        if (attempt <= this.maxRetries) {
          await this.sleep(this.retryDelayMs(undefined, attempt));
          continue;
        }

        const telemetry = this.buildTelemetry({
          requestedModel,
          actualModel: null,
          latencyMs: Date.now() - startedAt,
          promptTokens: null,
          completionTokens: null,
          totalTokens: null,
          status: "ERROR",
          errorMessage: message,
          attempts: attempt,
          requestId: null,
        });
        await this.reportTelemetry(telemetry);
        throw new AiProviderError(
          message,
          undefined,
          telemetry,
          code,
          category
        );
      } finally {
        clearTimeout(timer);
      }
    }

    const message = "Provider request failed after exhausting retries.";
    const telemetry = this.buildTelemetry({
      requestedModel,
      actualModel: null,
      latencyMs: Date.now() - startedAt,
      promptTokens: null,
      completionTokens: null,
      totalTokens: null,
      status: "ERROR",
      errorMessage: message,
      attempts: attempt,
      requestId: null,
    });
    await this.reportTelemetry(telemetry);
    throw new AiProviderError(
      message,
      undefined,
      telemetry,
      "PROVIDER_ERROR",
      "PROVIDER"
    );
  }

  private buildTelemetry(
    fields: Omit<ProviderTelemetry, "provider">
  ): ProviderTelemetry {
    return { provider: this.providerName, ...fields };
  }

  private retryDelayMs(res: Response | undefined, attempt: number): number {
    const retryAfter = res?.headers.get("retry-after");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
      }
      const retryAt = Date.parse(retryAfter);
      if (Number.isFinite(retryAt) && retryAt > Date.now()) {
        return Math.min(retryAt - Date.now(), MAX_RETRY_DELAY_MS);
      }
    }

    const exponential = Math.min(
      this.retryBaseDelayMs * 2 ** Math.max(0, attempt - 1),
      MAX_RETRY_DELAY_MS
    );
    if (exponential <= 0) return 0;
    const jitter = Math.floor(
      Math.random() * Math.min(100, exponential * 0.2)
    );
    return Math.min(exponential + jitter, MAX_RETRY_DELAY_MS);
  }

  private async sleep(ms: number): Promise<void> {
    if (ms <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async reportTelemetry(telemetry: ProviderTelemetry): Promise<void> {
    if (!this.onTelemetry) return;
    try {
      await this.onTelemetry(telemetry);
    } catch {
      // Telemetry sinks must never break inference.
    }
  }
}
