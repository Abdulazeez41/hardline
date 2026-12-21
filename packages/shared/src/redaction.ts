const SENSITIVE_KEY_PATTERNS = [
  /api[-_]?key/i,
  /secret/i,
  /password/i,
  /token/i,
  /authorization/i,
  /private[-_]?key/i,
  /cookie/i,
  /credential/i,
];

const SENSITIVE_VALUE_PATTERNS = [
  /^Bearer\s+[A-Za-z0-9._~+/=-]{8,}$/i,
  /^fw_[A-Za-z0-9_-]{12,}$/,
  /^sk-[A-Za-z0-9_-]{16,}$/,
];

const EMBEDDED_SENSITIVE_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}\b/gi, replacement: "$1[REDACTED]" },
  { pattern: /\bfw_[A-Za-z0-9_-]{12,}\b/g, replacement: "[REDACTED]" },
  { pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/g, replacement: "[REDACTED]" },
];

export const REDACTED_VALUE = "[REDACTED]";

function redactString(value: string): string {
  if (SENSITIVE_VALUE_PATTERNS.some((pattern) => pattern.test(value))) {
    return REDACTED_VALUE;
  }

  let redacted = value;
  for (const { pattern, replacement } of EMBEDDED_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

export function redactSecrets<T>(value: T): T {
  if (typeof value === "string") {
    return redactString(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(k))) {
        out[k] = REDACTED_VALUE;
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out as T;
  }
  return value;
}
