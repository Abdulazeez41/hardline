"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, GitCompare, Loader2, Play } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";

interface CampaignOption {
  id: string;
  status: string;
  passedChecks: number;
  totalChecks: number;
  startedAt: string;
  serverVersion: { versionName: string; server: { name: string } };
}

interface ComparisonRow {
  id: string;
  resolvedFindingsCount: number;
  remainingFindingsCount: number;
  newFindingsCount: number;
  createdAt: string;
  baselineCampaign: {
    id: string;
    serverVersion: { versionName: string; server: { name: string } };
  };
  candidateCampaign: {
    id: string;
    serverVersion: { versionName: string; server: { name: string } };
  };
  summary: {
    baselinePassRate?: number;
    candidatePassRate?: number;
    resolved?: Array<{ category: string; title: string; severity: string }>;
    remaining?: Array<{ category: string; title: string; severity: string }>;
  };
}

export default function ComparisonsPage() {
  const qc = useQueryClient();
  const [baselineId, setBaselineId] = useState("");
  const [candidateId, setCandidateId] = useState("");

  const { data, isLoading } = useQuery<{ comparisons: ComparisonRow[] }>({
    queryKey: ["comparisons"],
    queryFn: async () => (await fetch("/api/comparisons")).json(),
  });

  const { data: campaignsData } = useQuery<{ campaigns: CampaignOption[] }>({
    queryKey: ["campaigns"],
    queryFn: async () => (await fetch("/api/campaigns")).json(),
  });

  const completedCampaigns = (campaignsData?.campaigns ?? []).filter(
    (c) => c.status === "COMPLETED"
  );
  const selectedBaseline = baselineId || completedCampaigns[1]?.id || completedCampaigns[0]?.id || "";
  const selectedCandidate = candidateId || completedCampaigns[0]?.id || "";

  const compareCustom = useMutation({
    mutationFn: async () => {
      if (!selectedBaseline || !selectedCandidate) {
        throw new Error("Run at least two validation campaigns first to compare them.");
      }
      if (selectedBaseline === selectedCandidate) {
        throw new Error("Select two different campaigns to compare.");
      }
      const res = await fetch("/api/comparisons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baselineCampaignId: selectedBaseline,
          candidateCampaignId: selectedCandidate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Comparison failed");
      return json;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comparisons"] }),
  });

  const demoAudit = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/demo/run-audit", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Demo audit failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comparisons"] });
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      qc.invalidateQueries({ queryKey: ["findings"] });
      qc.invalidateQueries({ queryKey: ["servers"] });
    },
  });

  const comparisons = data?.comparisons ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
            Posture delta
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Security Posture Comparisons
          </h1>
          <p className="mt-2 max-w-3xl text-base leading-relaxed text-text-secondary">
            Compare insecure vs. hardened server versions deterministically to verify resolved
            findings and pass-rate improvements.
          </p>
        </div>

        <button
          type="button"
          disabled={demoAudit.isPending}
          onClick={() => demoAudit.mutate()}
          className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-60"
        >
          {demoAudit.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running v1 → v2 Audit…
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Run VaultNotes Demo
            </>
          )}
        </button>
      </div>

      {demoAudit.isError && (
        <div className="alert-danger rounded-2xl border px-4 py-3 text-sm">
          {(demoAudit.error as Error).message}
        </div>
      )}

      {completedCampaigns.length >= 2 && (
        <section className="surface-card rounded-3xl p-5 sm:p-6">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-peach">
            Compare any server campaigns
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            Pick any baseline and candidate campaign from your registered MCP servers to compare findings side by side.
          </p>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-text-muted">Baseline Campaign</span>
              <select
                value={selectedBaseline}
                onChange={(e) => setBaselineId(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              >
                {completedCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.serverVersion.server.name} · {c.serverVersion.versionName} ({c.passedChecks}/{c.totalChecks})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-text-muted">Candidate Campaign</span>
              <select
                value={selectedCandidate}
                onChange={(e) => setCandidateId(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              >
                {completedCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.serverVersion.server.name} · {c.serverVersion.versionName} ({c.passedChecks}/{c.totalChecks})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={compareCustom.isPending}
              onClick={() => compareCustom.mutate()}
              className="btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-60"
            >
              {compareCustom.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitCompare className="h-4 w-4" />
              )}
              Compare
            </button>
          </div>
          {compareCustom.isError && (
            <div className="alert-danger mt-3 rounded-xl border px-3.5 py-2.5 text-xs">
              {(compareCustom.error as Error).message}
            </div>
          )}
        </section>
      )}

      {isLoading ? (
        <div className="surface-card rounded-3xl p-10 text-base text-text-muted">
          Loading comparisons…
        </div>
      ) : comparisons.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-peach-soft text-peach">
            <GitCompare className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-semibold">No comparisons yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Run the VaultNotes defensive demo to generate a live v1-insecure vs v2-hardened posture
            comparison right here.
          </p>
          <button
            type="button"
            disabled={demoAudit.isPending}
            onClick={() => demoAudit.mutate()}
            className="btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-60"
          >
            {demoAudit.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running v1 → v2 Audit…
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run VaultNotes Demo
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {comparisons.map((comparison) => (
            <div key={comparison.id} className="surface-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">
                    {comparison.baselineCampaign.serverVersion.server.name}
                  </h2>
                  <p className="mt-1 font-mono text-sm text-text-muted">
                    {comparison.baselineCampaign.serverVersion.versionName} →{" "}
                    {comparison.candidateCampaign.serverVersion.versionName}
                  </p>
                </div>
                <StatusBadge
                  value={comparison.remainingFindingsCount === 0 ? "PASSED" : "FAILED"}
                />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-border bg-surface-warm p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-text-muted">
                    Resolved Findings
                  </div>
                  <div className="mt-2 text-3xl font-semibold text-success">
                    {comparison.resolvedFindingsCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-warm p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-text-muted">
                    Remaining Findings
                  </div>
                  <div className="mt-2 text-3xl font-semibold text-danger">
                    {comparison.remainingFindingsCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-warm p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-text-muted">
                    New Findings
                  </div>
                  <div className="mt-2 text-3xl font-semibold">
                    {comparison.newFindingsCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-warm p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-text-muted">
                    Validation Pass Rate
                  </div>
                  <div className="mt-2 font-mono text-base font-semibold">
                    {comparison.summary?.baselinePassRate ?? 0}% →{" "}
                    <span className="text-success">
                      {comparison.summary?.candidatePassRate ?? 0}%
                    </span>
                  </div>
                </div>
              </div>

              {comparison.summary?.resolved && comparison.summary.resolved.length > 0 && (
                <div className="mt-5 space-y-2">
                  <div className="text-sm font-semibold text-success">
                    Resolved Findings ({comparison.summary.resolved.length})
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {comparison.summary.resolved.map((item, index) => (
                      <div
                        key={`${item.title}-${index}`}
                        className="flex items-center gap-2.5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-2.5 text-sm"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        <span className="truncate font-medium">{item.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
