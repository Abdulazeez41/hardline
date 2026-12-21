import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AiConfigurationError,
  AiOutputValidationError,
  AiProviderError,
  FireworksAiProvider,
  analyzeToolsInParallel,
  type FireworksProviderConfig,
} from "@hardline/ai";
import {
  AiFindingDiagnosisSchema,
  redactSecrets,
} from "@hardline/shared";

const TestSchema = AiFindingDiagnosisSchema;

const VALID_DIAGNOSIS = {
  summary: "summary",
  observedFacts: ["observed fact"],
  rootCause: "root cause",
  defensiveRecommendations: ["recommendation"],
  suggestedPatch: "const safe = true;",
  confidence: "HIGH" as const,
};

type FetchInit = {
  method?: string;
  headers?: HeadersInit;
  body?: BodyInit | null;
  signal?: AbortSignal;
};

type FetchHandler = (
  url: string,
  init?: FetchInit
) => Promise<Response> | Response;

function installFetchMock(handler: FetchHandler) {
  const calls: Array<{
    url: string;
    init?: FetchInit;
    body?: Record<string, unknown>;
  }> = [];

  const fetchMock = vi.fn(async (input: unknown, init?: FetchInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : typeof (input as { url?: unknown })?.url === "string"
            ? String((input as { url: string }).url)
            : String(input);
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    calls.push({ url, init, body });
    return await handler(url, init);
  });

  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

function makeProvider(
  overrides: Partial<FireworksProviderConfig> = {}
): FireworksAiProvider {
  return new FireworksAiProvider({
    apiKey: "test-only-key",
    baseUrl: "http://127.0.0.1:3000/inference/v1",
    analysisModel: "accounts/fireworks/models/test-model",
    judgeModel: "auto",
    maxRetries: 0,
    timeoutMs: 1000,
    retryBaseDelayMs: 0,
    ...overrides,
  });
}

function request() {
  return {
    systemPrompt: "system prompt",
    userPrompt: "user prompt",
    schema: TestSchema,
  };
}

function jsonResponse(
  status: number,
  payload: unknown,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  });
}

function successResponse(
  content: unknown,
  model = "accounts/fireworks/models/actual-model"
): Response {
  return rawContentResponse(JSON.stringify(content), model);
}

function rawContentResponse(
  content: string,
  model = "accounts/fireworks/models/actual-model"
): Response {
  return jsonResponse(200, {
    model,
    choices: [
      {
        message: { content },
        finish_reason: "stop",
      },
    ],
    usage: {
      prompt_tokens: 10,
      completion_tokens: 5,
      total_tokens: 15,
    },
  });
}

async function captureRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error("Expected promise to reject");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FireworksAiProvider HTTP integration", () => {
  it("sends the verified Chat Completions request and returns structured output", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(
        200,
        {
          model: "accounts/fireworks/models/actual-model",
          choices: [
            {
              message: { content: JSON.stringify(VALID_DIAGNOSIS) },
              finish_reason: "stop",
            },
          ],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 5,
            total_tokens: 15,
          },
        },
        { "x-request-id": "req-123" }
      )
    );

    const provider = makeProvider();
    const result = await provider.completeStructured({
      ...request(),
      temperature: 0.2,
      maxOutputTokens: 256,
    });

    expect(result.data).toEqual(VALID_DIAGNOSIS);
    expect(result.telemetry).toMatchObject({
      provider: "fireworks",
      requestedModel: "accounts/fireworks/models/test-model",
      actualModel: "accounts/fireworks/models/actual-model",
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
      status: "OK",
      attempts: 1,
      requestId: "req-123",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "http://127.0.0.1:3000/inference/v1/chat/completions"
    );
    expect(calls[0]?.init?.method).toBe("POST");
    const headers = new Headers(calls[0]?.init?.headers);
    expect(headers.get("authorization")).toBe("Bearer test-only-key");
    expect(headers.get("x-fireworks-api-key")).toBeNull();
    expect(calls[0]?.body).toMatchObject({
      model: "accounts/fireworks/models/test-model",
      temperature: 0.2,
      max_tokens: 256,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "system prompt" },
        { role: "user", content: "user prompt" },
      ],
    });
    expect(calls[0]?.body).not.toHaveProperty("stream");
  });

  it("classifies 401 authentication failures without retrying", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(401, { error: "invalid credential secret-sentinel" })
    );

    const provider = makeProvider({ maxRetries: 2 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.statusCode).toBe(401);
    expect(aiErr.code).toBe("AUTHENTICATION_FAILED");
    expect(aiErr.category).toBe("AUTHENTICATION");
    expect(aiErr.message).not.toContain("secret-sentinel");
    expect(calls).toHaveLength(1);
  });

  it("classifies 402 billing or entitlement restrictions without retrying", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(402, {
        error: "entitlement restriction secret-sentinel",
      })
    );

    const provider = makeProvider({ maxRetries: 2 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.statusCode).toBe(402);
    expect(aiErr.code).toBe("BILLING_OR_ENTITLEMENT_RESTRICTED");
    expect(aiErr.category).toBe("BILLING_OR_ENTITLEMENT");
    expect(aiErr.message).not.toContain("secret-sentinel");
    expect(aiErr.message.toLowerCase()).not.toContain("purchase");
    expect(calls).toHaveLength(1);
  });

  it("classifies 403 authorization failures without retrying", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(403, { error: "forbidden secret-sentinel" })
    );

    const provider = makeProvider({ maxRetries: 2 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.statusCode).toBe(403);
    expect(aiErr.code).toBe("AUTHORIZATION_FAILED");
    expect(aiErr.category).toBe("AUTHORIZATION");
    expect(aiErr.message).not.toContain("secret-sentinel");
    expect(calls).toHaveLength(1);
  });

  it("distinguishes a missing model from a missing endpoint on 404", async () => {
    for (const [body, expectedCode] of [
      [{ error: "model not found" }, "MODEL_NOT_FOUND"],
      [{ error: "endpoint not found" }, "ENDPOINT_NOT_FOUND"],
      [{ error: "not found" }, "NOT_FOUND"],
    ] as const) {
      const { calls } = installFetchMock(() => jsonResponse(404, body));
      const provider = makeProvider({ maxRetries: 2 });
      const err = await captureRejection(
        provider.completeStructured(request())
      );
      expect(err).toBeInstanceOf(AiProviderError);
      const aiErr = err as AiProviderError;
      expect(aiErr.statusCode).toBe(404);
      expect(aiErr.code).toBe(expectedCode);
      expect(aiErr.category).toBe("NOT_FOUND");
      expect(aiErr.message).not.toContain("secret-sentinel");
      expect(calls).toHaveLength(1);
      vi.unstubAllGlobals();
    }
  });

  it("retries 429 responses and succeeds when a retry is accepted", async () => {
    let calls = 0;
    installFetchMock(() => {
      calls += 1;
      if (calls === 1) {
        return jsonResponse(
          429,
          { error: "rate limited" },
          { "retry-after": "0" }
        );
      }
      return successResponse(VALID_DIAGNOSIS);
    });

    const provider = makeProvider({ maxRetries: 1 });
    const result = await provider.completeStructured(request());
    expect(result.data).toEqual(VALID_DIAGNOSIS);
    expect(result.telemetry.attempts).toBe(2);
    expect(calls).toBe(2);
  });

  it("classifies exhausted 429 responses as rate limited", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(429, { error: "rate limited" }, { "retry-after": "0" })
    );

    const provider = makeProvider({ maxRetries: 1 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.statusCode).toBe(429);
    expect(aiErr.code).toBe("RATE_LIMITED");
    expect(aiErr.category).toBe("RATE_LIMIT");
    expect(aiErr.telemetry?.attempts).toBe(2);
    expect(calls).toHaveLength(2);
  });

  it.each([500, 503])(
    "classifies and retries %i provider server errors",
    async (status) => {
      const { calls } = installFetchMock(() =>
        jsonResponse(status, { error: "provider failure" })
      );

      const provider = makeProvider({ maxRetries: 1 });
      const err = await captureRejection(
        provider.completeStructured(request())
      );
      expect(err).toBeInstanceOf(AiProviderError);
      const aiErr = err as AiProviderError;
      expect(aiErr.statusCode).toBe(status);
      expect(aiErr.code).toBe("PROVIDER_SERVER_ERROR");
      expect(aiErr.category).toBe("PROVIDER");
      expect(aiErr.telemetry?.attempts).toBe(2);
      expect(calls).toHaveLength(2);
    }
  );

  it("classifies timeout failures", async () => {
    installFetchMock(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          if (init?.signal?.aborted) {
            reject(new DOMException("Aborted", "AbortError"));
            return;
          }
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true }
          );
        })
    );

    const provider = makeProvider({ maxRetries: 0, timeoutMs: 20 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.code).toBe("TIMEOUT");
    expect(aiErr.category).toBe("TIMEOUT");
    expect(aiErr.statusCode).toBeUndefined();
    expect(aiErr.message).toContain("timed out");
  });

  it("classifies network failures", async () => {
    installFetchMock(() => {
      throw new TypeError("fetch failed");
    });

    const provider = makeProvider({ maxRetries: 0 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const aiErr = err as AiProviderError;
    expect(aiErr.code).toBe("NETWORK_ERROR");
    expect(aiErr.category).toBe("NETWORK");
    expect(aiErr.statusCode).toBeUndefined();
    expect(aiErr.message).toContain("network error");
  });

  it("rejects malformed provider response envelopes", async () => {
    installFetchMock(
      () =>
        new Response("not-json", {
          status: 200,
          headers: { "content-type": "application/json" },
        })
    );

    const provider = makeProvider();
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiOutputValidationError);
    expect((err as AiOutputValidationError).code).toBe(
      "INVALID_PROVIDER_RESPONSE"
    );
  });

  it("rejects model output that fails Zod validation", async () => {
    installFetchMock(() => successResponse({ wrong: "shape" }));

    const provider = makeProvider();
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiOutputValidationError);
    const aiErr = err as AiOutputValidationError;
    expect(aiErr.code).toBe("INVALID_MODEL_OUTPUT");
    expect(aiErr.message).toContain("Zod validation");
  });

  it("parses JSON wrapped in a Markdown fence with surrounding prose", async () => {
    installFetchMock(() =>
      rawContentResponse(
        `Here is the analysis:\n\n\`\`\`json\n${JSON.stringify(
          VALID_DIAGNOSIS
        )}\n\`\`\`\n\nDone.`
      )
    );

    const provider = makeProvider();
    const result = await provider.completeStructured(request());
    expect(result.data).toEqual(VALID_DIAGNOSIS);
  });

  it("repairs raw newlines inside JSON strings and trailing commas", async () => {
    const rawJson = `{
      "summary": "summary",
      "observedFacts": ["observed fact"],
      "rootCause": "root cause",
      "defensiveRecommendations": ["recommendation"],
      "suggestedPatch": "const resolved = path.resolve(root, name);
if (!resolved.startsWith(root)) {
  throw new Error('denied');
}",
      "confidence": "HIGH",
    }`;
    installFetchMock(() => rawContentResponse(rawJson));

    const provider = makeProvider();
    const result = await provider.completeStructured(request());
    expect(result.data.summary).toBe("summary");
    expect(result.data.suggestedPatch).toContain("\n");
    expect(result.data.confidence).toBe("HIGH");
  });

  it("extracts the valid JSON object from surrounding prose with braces", async () => {
    installFetchMock(() =>
      rawContentResponse(
        `Analysis:\n${JSON.stringify(
          VALID_DIAGNOSIS
        )}\nNote: this is a {draft} summary.`
      )
    );

    const provider = makeProvider();
    const result = await provider.completeStructured(request());
    expect(result.data).toEqual(VALID_DIAGNOSIS);
  });

  it("rejects non-JSON model content", async () => {
    installFetchMock(() =>
      rawContentResponse("I cannot produce JSON for this request.")
    );

    const provider = makeProvider();
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiOutputValidationError);
    expect((err as AiOutputValidationError).code).toBe("INVALID_MODEL_OUTPUT");
  });

  it("enforces bounded retry limits", async () => {
    const { calls } = installFetchMock(() =>
      jsonResponse(503, { error: "unavailable" })
    );

    const provider = makeProvider({ maxRetries: 2 });
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    expect((err as AiProviderError).code).toBe("PROVIDER_SERVER_ERROR");
    expect((err as AiProviderError).telemetry?.attempts).toBe(3);
    expect(calls).toHaveLength(3);
  });

  it("honors Retry-After for retryable 429 responses", async () => {
    let calls = 0;
    const startedAt = Date.now();
    installFetchMock(() => {
      calls += 1;
      if (calls === 1) {
        return jsonResponse(
          429,
          { error: "rate limited" },
          { "retry-after": "0.05" }
        );
      }
      return successResponse(VALID_DIAGNOSIS);
    });

    const provider = makeProvider({ maxRetries: 1, retryBaseDelayMs: 0 });
    const result = await provider.completeStructured(request());
    expect(result.data).toEqual(VALID_DIAGNOSIS);
    expect(calls).toBe(2);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(35);
  });

  it("does not expose secrets from provider error bodies", async () => {
    installFetchMock(() =>
      jsonResponse(500, {
        error:
          "Authorization: Bearer sk-secret-1234567890 fw_abcdefghijklmnop",
      })
    );

    const provider = makeProvider();
    const err = await captureRejection(provider.completeStructured(request()));
    expect(err).toBeInstanceOf(AiProviderError);
    const message = (err as AiProviderError).message;
    expect(message).not.toContain("sk-secret-1234567890");
    expect(message).not.toContain("fw_abcdefghijklmnop");

    expect(redactSecrets("Authorization: Bearer abcdefghijklmnop")).not.toContain(
      "abcdefghijklmnop"
    );
    expect(redactSecrets("fw_abcdefghijklmnop")).toBe("[REDACTED]");
  });

  it("isolates parallel analysis failures per tool", async () => {
    installFetchMock((_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        messages: Array<{ role: string; content: string }>;
      };
      const tool = JSON.parse(body.messages[1]?.content ?? "{}") as {
        toolName?: string;
      };
      if (tool.toolName === "bad_tool") {
        return jsonResponse(503, { error: "provider unavailable" });
      }
      return successResponse({
        toolName: tool.toolName,
        category: "SCHEMA_VALIDATION",
        severity: "MEDIUM",
        confidence: "HIGH",
        observedEvidence: ["schema evidence"],
        explanation: "explanation",
        recommendedImprovement: "improvement",
      });
    });

    const provider = makeProvider({ maxRetries: 0 });
    const result = await analyzeToolsInParallel(
      provider,
      [
        {
          toolName: "good_tool",
          description: "good tool",
          inputSchema: { type: "object" },
        },
        {
          toolName: "bad_tool",
          description: "bad tool",
          inputSchema: { type: "object" },
        },
      ],
      2
    );

    expect(result.analyses).toHaveLength(1);
    expect(result.failures).toHaveLength(1);
    expect(result.results).toHaveLength(2);
    expect(result.failures[0]).toMatchObject({
      toolName: "bad_tool",
      code: "PROVIDER_SERVER_ERROR",
      category: "PROVIDER",
      statusCode: 503,
    });
  });

  it("validates provider URLs and model configuration", async () => {
    const validDirect = new FireworksAiProvider({
      apiKey: "test-only-key",
      baseUrl: "https://api.fireworks.ai/inference/v1",
      analysisModel: "accounts/fireworks/models/test-model",
      judgeModel: "auto",
    });
    expect(validDirect.isConfigured()).toBe(true);
    expect(validDirect.baseUrl).toBe("https://api.fireworks.ai/inference/v1");
    expect(validDirect.judgeModel).toBe("accounts/fireworks/models/test-model");

    const validNexusResidency = new FireworksAiProvider({
      apiKey: "test-only-key",
      baseUrl: "https://us.api.fireworks.ai/inference/v1/",
      analysisModel: "accounts/fireworks/models/test-model",
      judgeModel: "auto",
    });
    expect(validNexusResidency.isConfigured()).toBe(true);
    expect(validNexusResidency.baseUrl).toBe(
      "https://us.api.fireworks.ai/inference/v1"
    );

    for (const baseUrl of [
      "https://evil.example/inference/v1",
      "http://api.fireworks.ai/inference/v1",
      "https://api.fireworks.ai/inference/v1/responses",
      "https://api.fireworks.ai/inference/v1/chat/completions",
      "https://user:pass@api.fireworks.ai/inference/v1",
      "https://api.fireworks.ai/inference/v1?token=secret",
    ]) {
      const provider = new FireworksAiProvider({
        apiKey: "test-only-key",
        baseUrl,
        analysisModel: "accounts/fireworks/models/test-model",
        judgeModel: "auto",
      });
      expect(provider.isConfigured()).toBe(false);
      expect(provider.configurationError).toBeTruthy();
    }

    const badModel = new FireworksAiProvider({
      apiKey: "test-only-key",
      baseUrl: "https://api.fireworks.ai/inference/v1",
      analysisModel: "bad model with spaces",
      judgeModel: "auto",
    });
    expect(badModel.isConfigured()).toBe(false);
    expect(badModel.configurationError).toContain("invalid characters");

    const err = await captureRejection(
      new FireworksAiProvider({
        apiKey: "",
        baseUrl: "https://api.fireworks.ai/inference/v1",
        analysisModel: "accounts/fireworks/models/test-model",
        judgeModel: "auto",
      }).completeStructured(request())
    );
    expect(err).toBeInstanceOf(AiConfigurationError);
  });
});
