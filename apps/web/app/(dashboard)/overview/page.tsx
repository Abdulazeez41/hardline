"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Loader2,
  Play,
  Plus,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/shared/status-badge";

export default function OverviewPage() {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: serversRes } = useQuery<{
    servers: Array<{
      id: string;
      status: string;
      versions: Array<{ _count: { tools: number } }>;
    }>;
  }>({
    queryKey: ["servers"],
    queryFn: async () => (await fetch("/api/servers")).json(),
  });

  const { data: campaignsRes } = useQuery<{
    campaigns: Array<{
      id: string;
      status: string;
      passedChecks: number;
      failedChecks: number;
      totalChecks: number;
      startedAt: string;
      serverVersion: { versionName: string; server: { name: string } };
      _count: { findings: number };
    }>;
  }>({
    queryKey: ["campaigns"],
    queryFn: async () => (await fetch("/api/campaigns")).json(),
  });

  const { data: findingsRes } = useQuery<{
    findings: Array<{ id: string; severity: string; title: string; category: string }>;
  }>({
    queryKey: ["findings"],
    queryFn: async () => (await fetch("/api/findings")).json(),
  });

  const { data: settingsRes } = useQuery<{
    ai: {
      configured: boolean;
      configurationError?: string | null;
      analysisModel: string;
      judgeModel: string;
    };
  }>({
    queryKey: ["settings"],
    queryFn: async () => (await fetch("/api/settings")).json(),
  });

  const demoAudit = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/demo/run-audit", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Audit demo failed");
      return json as { comparisonId: string };
    },
    onSuccess: (data) => {
      qc.invalidateQueries();
      router.push(`/comparisons?id=${data.comparisonId}`);
    },
  });

  const servers = serversRes?.servers ?? [];
  const campaigns = campaignsRes?.campaigns ?? [];
  const findings = findingsRes?.findings ?? [];
  const totalTools = servers.reduce(
    (sum, s) => sum + (s.versions[0]?._count.tools ?? 0),
    0
  );

  const flow = [
    {
      step: "01",
      label: "Connect",
      detail: "Register a local MCP server",
      value: servers.length,
      suffix: "servers",
      href: "/servers",
      icon: Server,
    },
    {
      step: "02",
      label: "Discover",
      detail: "Index tools and input schemas",
      value: totalTools,
      suffix: "tools",
      href: "/analysis",
      icon: ScanSearch,
    },
    {
      step: "03",
      label: "Validate",
      detail: "Run deterministic defensive checks",
      value: campaigns.length,
      suffix: "campaigns",
      href: "/campaigns",
      icon: ShieldCheck,
    },
    {
      step: "04",
      label: "Remediate",
      detail: "Review evidence and advisory fixes",
      value: findings.length,
      suffix: "findings",
      href: "/findings",
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
            Trust workbench
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Security Posture Overview
          </h1>
          <p className="mt-2 max-w-3xl text-base leading-relaxed text-text-secondary">
            One clear source of truth for connecting MCP servers, discovering tools, running
            defensive validation, and reviewing remediation evidence.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/servers"
            className="btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
          >
            <Plus className="h-4 w-4" />
            Connect MCP Server
          </Link>
          <button
            type="button"
            onClick={() => demoAudit.mutate()}
            disabled={demoAudit.isPending}
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm disabled:opacity-60"
          >
            {demoAudit.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running VaultNotes Audit…
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run VaultNotes Demo
              </>
            )}
          </button>
        </div>
      </div>

      {demoAudit.isError && (
        <div className="alert-danger rounded-2xl border px-4 py-3 text-sm">
          {(demoAudit.error as Error).message}
        </div>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Platform flow</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Follow the path from server connection to reviewable remediation.
            </p>
          </div>
          <Link
            href="/servers"
            className="hidden items-center gap-1.5 text-sm font-medium text-peach transition-colors hover:text-peach-strong sm:inline-flex"
          >
            Start with a server <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {flow.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.step}
                href={item.href}
                className="surface-card group relative overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 hover:border-peach/40 hover:shadow-glow"
              >
                <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-coral/10 blur-2xl transition-opacity group-hover:opacity-100" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-peach-soft text-peach transition-transform group-hover:scale-105">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-text-muted">
                    {item.step}
                  </span>
                </div>
                <div className="relative mt-4">
                  <div className="text-base font-semibold">{item.label}</div>
                  <div className="mt-1 text-sm text-text-secondary">{item.detail}</div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tracking-tight">{item.value}</span>
                    <span className="text-sm text-text-muted">{item.suffix}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="surface-card rounded-3xl p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Recent Validation Campaigns</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Deterministic runs and their latest posture results.
              </p>
            </div>
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-peach transition-colors hover:text-peach-strong"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {campaigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-warm p-6 text-sm leading-relaxed text-text-secondary">
              No campaigns executed yet. Connect a server or run the VaultNotes demo to validate
              a version live.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {campaigns.slice(0, 5).map((campaign) => (
                <div
                  key={campaign.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="truncate text-base font-semibold">
                      {campaign.serverVersion.server.name}
                    </div>
                    <div className="mt-1 font-mono text-xs text-text-muted">
                      {campaign.serverVersion.versionName} · {campaign.passedChecks}/
                      {campaign.totalChecks} checks passed · {campaign._count.findings} findings
                    </div>
                  </div>
                  <StatusBadge value={campaign.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Fireworks AI</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Advisory remediation and root-cause analysis.
              </p>
            </div>
            <StatusBadge value={settingsRes?.ai.configured ? "ACTIVE" : "DISCONNECTED"} />
          </div>

          <dl className="mt-5 grid gap-3">
            <div className="rounded-2xl border border-border bg-surface-warm p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
                Analysis Model
              </dt>
              <dd className="mt-1.5 break-all font-mono text-sm text-text-primary">
                {settingsRes?.ai.analysisModel ?? "—"}
              </dd>
            </div>
            <div className="rounded-2xl border border-border bg-surface-warm p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
                Remediation Judge Model
              </dt>
              <dd className="mt-1.5 break-all font-mono text-sm text-text-primary">
                {settingsRes?.ai.judgeModel ?? "auto"}
              </dd>
            </div>
          </dl>

          {settingsRes?.ai.configurationError && (
            <div className="alert-warning mt-4 rounded-xl border px-4 py-3 text-sm">
              {settingsRes.ai.configurationError}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-white/[0.03] p-4 text-sm text-text-secondary sm:flex-row sm:items-center sm:justify-between">
            <span>Deterministic auditing works independently of AI availability.</span>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 font-medium text-peach transition-colors hover:text-peach-strong"
            >
              View settings <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
