"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Play, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";

interface CampaignRow {
  id: string;
  status: string;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  startedAt: string;
  serverVersion: { versionName: string; server: { name: string } };
  validationSuite: { name: string };
  _count: { findings: number };
}

interface ServerItem {
  id: string;
  projectId: string;
  name: string;
  versions: Array<{ id: string; versionName: string }>;
}

function formatUtcTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export default function CampaignsPage() {
  const qc = useQueryClient();
  const [selectedVersionId, setSelectedVersionId] = useState("");

  const { data: serversRes } = useQuery<{ servers: ServerItem[] }>({
    queryKey: ["servers"],
    queryFn: async () => (await fetch("/api/servers")).json(),
  });

  const { data: campaignsRes, isLoading } = useQuery<{
    campaigns: CampaignRow[];
    suites: Array<{ id: string; name: string }>;
  }>({
    queryKey: ["campaigns"],
    queryFn: async () => (await fetch("/api/campaigns")).json(),
  });

  const allVersions =
    serversRes?.servers.flatMap((server) =>
      server.versions.map((version) => ({
        id: version.id,
        projectId: server.projectId,
        label: `${server.name} · ${version.versionName}`,
      }))
    ) ?? [];

  const chosenVersion =
    allVersions.find((version) => version.id === selectedVersionId) ?? allVersions[0];

  const runCampaign = useMutation({
    mutationFn: async () => {
      if (!chosenVersion) throw new Error("Select a server version");
      const createRes = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: chosenVersion.projectId,
          serverVersionId: chosenVersion.id,
          validationSuiteId: campaignsRes?.suites[0]?.id,
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok) throw new Error(created.error ?? "Create failed");

      const startRes = await fetch(`/api/campaigns/${created.campaign.id}/start`, {
        method: "POST",
      });
      const started = await startRes.json();
      if (!startRes.ok) throw new Error(started.error ?? "Execution failed");
      return started;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      qc.invalidateQueries({ queryKey: ["findings"] });
    },
  });

  const campaigns = campaignsRes?.campaigns ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
            Defensive runs
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Validation Campaigns</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-secondary">
            Execute deterministic static metadata, JSON schema, config, and safe local fixture
            validation campaigns.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={chosenVersion?.id ?? ""}
            onChange={(event) => setSelectedVersionId(event.target.value)}
            className="input-surface max-w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
          >
            {allVersions.length === 0 && <option value="">No server versions</option>}
            {allVersions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={runCampaign.isPending || !chosenVersion}
            onClick={() => runCampaign.mutate()}
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm disabled:opacity-60"
          >
            {runCampaign.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run Validation
          </button>
        </div>
      </div>

      {runCampaign.isError && (
        <div className="alert-danger rounded-2xl border px-4 py-3 text-sm">
          {(runCampaign.error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="surface-card rounded-3xl p-10 text-base text-text-muted">
          Loading campaigns…
        </div>
      ) : campaigns.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <h2 className="text-xl font-semibold">No campaigns yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Select a connected server version above and run your first validation campaign.
          </p>
          {allVersions.length === 0 && (
            <Link
              href="/servers"
              className="btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm"
            >
              <Plus className="h-4 w-4" />
              Connect MCP Server
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="surface-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:p-6 xl:flex-row xl:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-semibold">
                    {campaign.serverVersion.server.name}
                  </span>
                  <span className="font-mono text-sm text-peach">
                    {campaign.serverVersion.versionName}
                  </span>
                  <StatusBadge value={campaign.status} />
                </div>
                <div className="mt-2 font-mono text-xs leading-relaxed text-text-muted">
                  {campaign.passedChecks} passed · {campaign.failedChecks} failed (
                  {campaign.totalChecks} total) · {campaign._count.findings} findings ·{" "}
                  {formatUtcTimestamp(campaign.startedAt)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/exports/${campaign.id}?format=markdown`}
                  className="btn-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <Download className="h-4 w-4" /> Markdown
                </a>
                <a
                  href={`/api/exports/${campaign.id}?format=json`}
                  className="btn-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <Download className="h-4 w-4" /> JSON
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
