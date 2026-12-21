import { NextResponse } from "next/server";
import { redactSecrets } from "@hardline/shared";
import { ZodError } from "zod";

type AiProviderErrorLike = Error & {
  statusCode?: number;
  code?: string;
  category?: string;
  telemetry?: unknown;
};

type AiOutputValidationErrorLike = Error & {
  code?: string;
  telemetry?: unknown;
};

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function apiError(
  message: string,
  status = 400,
  details?: Record<string, unknown>
) {
  return NextResponse.json(
    { error: message, ...(details ? { details } : {}) },
    { status }
  );
}

export function aiProviderErrorHttpStatus(
  code?: string,
  statusCode?: number
): number {
  switch (code) {
    case "AUTHENTICATION_FAILED":
      return 401;
    case "AUTHORIZATION_FAILED":
      return 403;
    case "BILLING_OR_ENTITLEMENT_RESTRICTED":
      return 402;
    case "MODEL_NOT_FOUND":
    case "ENDPOINT_NOT_FOUND":
    case "NOT_FOUND":
      return 404;
    case "RATE_LIMITED":
      return 429;
    case "TIMEOUT":
      return 504;
    case "NETWORK_ERROR":
    case "PROVIDER_SERVER_ERROR":
    case "PROVIDER_REQUEST_ERROR":
    case "PROVIDER_ERROR":
      return 502;
    case "CONFIGURATION_ERROR":
      return 503;
    default:
      switch (statusCode) {
        case 401:
          return 401;
        case 403:
          return 403;
        case 402:
          return 402;
        case 404:
          return 404;
        case 429:
          return 429;
        case 504:
          return 504;
        default:
          return 502;
      }
  }
}

export function handleRouteError(err: unknown) {
  if (err instanceof ZodError) {
    return apiError("Validation failed", 400, {
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  if (err instanceof Error) {
    if (err.name === "AiConfigurationError") {
      const code = (err as Error & { code?: string }).code ?? "CONFIGURATION_ERROR";
      return apiError(err.message, 503, { code, category: "CONFIGURATION" });
    }
    if (err.name === "McpSecurityError") {
      return apiError(err.message, 400, { code: err.name });
    }
    if (err.name === "AiOutputValidationError") {
      const aiErr = err as AiOutputValidationErrorLike;
      return apiError(err.message, 502, {
        code: aiErr.code ?? "INVALID_PROVIDER_RESPONSE",
        category: "INVALID_RESPONSE",
        ...(aiErr.telemetry ? { telemetry: aiErr.telemetry } : {}),
      });
    }
    if (err.name === "AiProviderError") {
      const aiErr = err as AiProviderErrorLike;
      const httpStatus = aiProviderErrorHttpStatus(aiErr.code, aiErr.statusCode);
      return apiError(err.message, httpStatus, {
        code: aiErr.code ?? "PROVIDER_ERROR",
        category: aiErr.category ?? "PROVIDER",
        ...(typeof aiErr.statusCode === "number"
          ? { upstreamStatus: aiErr.statusCode }
          : {}),
        ...(aiErr.telemetry ? { telemetry: aiErr.telemetry } : {}),
      });
    }
    const safeMessage = redactSecrets(err.message);
    console.error("[Hardline API Error]", err.name, safeMessage);
    return apiError(safeMessage, 500);
  }
  return apiError("Unexpected server error", 500);
}
