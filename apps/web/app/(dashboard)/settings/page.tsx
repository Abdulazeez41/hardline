"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ShieldCheck, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

export default function SettingsPage() {
  const { data } = useQuery<{
    ai: {
      provider: string;
      configured: boolean;
      configurationError?: string | null;
      analysisModel: string;
      judgeModel: string;
      baseUrl: string;
      timeoutMs?: number;
      maxRetries?: number;
      maxOutputTokens?: number;
    };
    security: {
      localStdioEnabled: boolean;
      allowedExecutables: string[];
      defaultTimeoutMs: number;
      fixtureOnlyValidation: boolean;
    };
  }>({
    queryKey: ["settings"],
    queryFn: async () => (await fetch("/api/settings")).json(),
  });

  return (
    <div className="w-full space-y-8">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
          Runtime configuration
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-secondary">
          Environment-based configuration for Fireworks AI inference and local defensive security
          boundaries. Saved API keys are never exposed.
        </p>
      </div>

      <section className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-peach-soft text-peach">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Fireworks AI Configuration</h2>
              <p className="text-sm text-text-secondary">
                Model routing and inference limits for remediation analysis.
              </p>
            </div>
          </div>
          <StatusBadge value={data?.ai.configured ? "ACTIVE" : "DISCONNECTED"} />
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface-warm p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
              Analysis Model
            </dt>
            <dd className="mt-2 break-all font-mono text-sm text-text-primary">
              {data?.ai.analysisModel ?? "—"}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-surface-warm p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
              Judge / Remediation Model
            </dt>
            <dd className="mt-2 break-all font-mono text-sm text-text-primary">
              {data?.ai.judgeModel ?? "—"}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-surface-warm p-4 sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
              Provider Base URL
            </dt>
            <dd className="mt-2 break-all font-mono text-sm text-text-primary">
              {data?.ai.baseUrl || "—"}
            </dd>
          </div>
        </dl>

        {data?.ai.configurationError && (
          <div className="alert-warning mt-4 flex items-start gap-2.5 rounded-2xl border p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>{data.ai.configurationError}</span>
          </div>
        )}
      </section>

      <section className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-peach-soft text-peach">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Defensive Execution Boundaries</h2>
              <p className="text-sm text-text-secondary">
                Local process controls and fixture-only validation guarantees.
              </p>
            </div>
          </div>
          <StatusBadge value={data?.security.fixtureOnlyValidation ? "ACTIVE" : "DISCONNECTED"} />
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface-warm p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
              Allowed Local Executables
            </dt>
            <dd className="mt-2 break-words font-mono text-sm text-text-primary">
              {data?.security.allowedExecutables.join(", ") ?? "—"}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-surface-warm p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
              Default Timeout
            </dt>
            <dd className="mt-2 font-mono text-sm text-text-primary">
              {data?.security.defaultTimeoutMs ?? 10000} ms
            </dd>
          </div>
        </dl>

        <p className="mt-5 rounded-2xl border border-border bg-white/[0.03] p-4 text-sm leading-relaxed text-text-secondary">
          Active regression validation runs strictly against locally controlled synthetic fixtures
          (<code className="font-mono text-text-primary">isControlledFixture: true</code>) with
          zero outbound network requests and secret-stripped child environments.
        </p>
      </section>
    </div>
  );
}
