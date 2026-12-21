"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";

interface FindingItem {
  id: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  evidence: unknown;
  suggestedPatch: string | null;
  aiDiagnosis: {
    summary?: string;
    observedFacts?: string[];
    rootCause?: string;
    defensiveRecommendations?: string[];
    suggestedPatch?: string;
    telemetry?: { actualModel?: string | null; latencyMs?: number };
  } | null;
  campaign: {
    serverVersion: { versionName: string; server: { name: string } };
  };
}

export default function FindingsPage() {
  const qc = useQueryClient();
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ findings: FindingItem[] }>({
    queryKey: ["findings"],
    queryFn: async () => (await fetch("/api/findings")).json(),
  });

  const diagnoseMut = useMutation({
    mutationFn: async (findingId: string) => {
      setAiError(null);
      const res = await fetch(`/api/findings/${findingId}/diagnose`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "AI diagnosis failed");
      return json;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["findings"] }),
    onError: (err: Error) => setAiError(err.message),
  });

  const findings = data?.findings ?? [];
  const pendingId = diagnoseMut.isPending ? diagnoseMut.variables : null;

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
          Evidence &amp; remediation
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Findings &amp; Remediation
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-text-secondary">
          Deterministic security findings with observed evidence, reviewable defensive patches, and
          optional Fireworks AI root-cause diagnosis.
        </p>
      </div>

      {aiError && (
        <div className="alert-warning flex items-start gap-3 rounded-2xl border p-4 text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <div className="font-semibold">Fireworks AI Analysis Unavailable</div>
            <p className="mt-1 leading-relaxed text-text-secondary">{aiError}</p>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="surface-card rounded-3xl p-10 text-base text-text-muted">
          Loading findings…
        </div>
      ) : findings.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <h2 className="text-xl font-semibold">No findings recorded yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Run a validation campaign to audit your MCP servers and generate deterministic
            findings.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {findings.map((finding) => (
            <article key={finding.id} className="surface-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusBadge value={finding.severity} />
                    <span className="rounded-lg border border-border bg-surface-warm px-2.5 py-1 font-mono text-xs text-text-secondary">
                      {finding.category}
                    </span>
                    <span className="font-mono text-xs text-text-muted">
                      {finding.campaign.serverVersion.server.name} ·{" "}
                      {finding.campaign.serverVersion.versionName}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold tracking-tight sm:text-xl">
                    {finding.title}
                  </h2>
                  <p className="mt-2 max-w-4xl text-sm leading-relaxed text-text-secondary">
                    {finding.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={diagnoseMut.isPending}
                  onClick={() => diagnoseMut.mutate(finding.id)}
                  className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm disabled:opacity-60"
                >
                  {pendingId === finding.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Diagnose with Fireworks
                </button>
              </div>

              <div className="mt-5 grid gap-4 lg:grid-cols-2">
                <div className="min-w-0">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Deterministic Evidence
                  </div>
                  <pre className="code-surface max-h-64 overflow-auto rounded-2xl p-4 text-xs leading-relaxed">
                    {JSON.stringify(finding.evidence, null, 2)}
                  </pre>
                </div>

                {finding.suggestedPatch && (
                  <div className="min-w-0">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                      <span>Suggested Defensive Patch (Review Required)</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(finding.suggestedPatch ?? "");
                          setCopiedId(finding.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex items-center gap-1.5 text-peach transition-colors hover:text-peach-strong"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedId === finding.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="code-surface max-h-64 overflow-auto rounded-2xl p-4 text-xs leading-relaxed">
                      {finding.suggestedPatch}
                    </pre>
                  </div>
                )}
              </div>

              {finding.aiDiagnosis && (
                <div className="mt-5 rounded-2xl border border-peach/25 bg-peach-soft p-4 sm:p-5">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2 text-sm font-semibold text-peach">
                      <Sparkles className="h-4 w-4" />
                      Fireworks AI Remediation Analysis
                    </div>
                    {finding.aiDiagnosis.telemetry?.actualModel && (
                      <span className="font-mono text-xs text-text-muted">
                        Model: {finding.aiDiagnosis.telemetry.actualModel} (
                        {finding.aiDiagnosis.telemetry.latencyMs}ms)
                      </span>
                    )}
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
                    {finding.aiDiagnosis.summary}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                    <strong className="text-text-primary">Root Cause:</strong>{" "}
                    {finding.aiDiagnosis.rootCause}
                  </p>

                  {(finding.aiDiagnosis.observedFacts?.length ||
                    finding.aiDiagnosis.defensiveRecommendations?.length ||
                    finding.aiDiagnosis.suggestedPatch) && (
                    <details className="group mt-4 rounded-xl border border-border bg-background-elevated/70 px-4 py-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-text-primary">
                        View full remediation guidance
                        <ChevronDown className="h-4 w-4 text-text-muted transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-3 space-y-3 text-sm">
                        {finding.aiDiagnosis.observedFacts &&
                          finding.aiDiagnosis.observedFacts.length > 0 && (
                            <div>
                              <div className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                                Observed Facts
                              </div>
                              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-text-secondary">
                                {finding.aiDiagnosis.observedFacts.map((fact, index) => (
                                  <li key={index}>{fact}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        {finding.aiDiagnosis.defensiveRecommendations &&
                          finding.aiDiagnosis.defensiveRecommendations.length > 0 && (
                            <div>
                              <div className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                                Defensive Recommendations
                              </div>
                              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-text-secondary">
                                {finding.aiDiagnosis.defensiveRecommendations.map(
                                  (recommendation, index) => (
                                    <li key={index}>{recommendation}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        {finding.aiDiagnosis.suggestedPatch && (
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                              AI Suggested Patch (Review Required)
                            </div>
                            <pre className="code-surface mt-1.5 max-h-64 overflow-auto rounded-xl p-3 text-xs leading-relaxed">
                              {finding.aiDiagnosis.suggestedPatch}
                            </pre>
                          </div>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
