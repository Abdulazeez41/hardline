"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";

interface Flag {
  ruleId: string;
  category: string;
  severity: string;
  confidence: string;
  title: string;
  description: string;
  observedEvidence: string;
  recommendation: string;
}

interface ServerItem {
  id: string;
  name: string;
  versions: Array<{
    id: string;
    versionName: string;
    tools: Array<{
      id: string;
      toolName: string;
      description: string;
      inputSchema: Record<string, unknown>;
      staticRiskFlags: Flag[];
    }>;
  }>;
}

export default function AnalysisPage() {
  const [selectedServerId, setSelectedServerId] = useState("");
  const { data } = useQuery<{ servers: ServerItem[] }>({
    queryKey: ["servers"],
    queryFn: async () => (await fetch("/api/servers")).json(),
  });

  const servers = data?.servers ?? [];
  const activeServer =
    servers.find((s) => s.id === selectedServerId) ?? servers[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
            Static audit
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Security Analysis</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-secondary">
            Static metadata hygiene and JSON Schema defensive linting across discovered MCP tools.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {servers.length > 0 && (
            <select
              value={activeServer?.id ?? ""}
              onChange={(event) => setSelectedServerId(event.target.value)}
              className="input-surface max-w-full rounded-xl px-3.5 py-2.5 text-sm font-medium"
            >
              {servers.map((server) => (
                <option key={server.id} value={server.id}>
                  {server.name}
                </option>
              ))}
            </select>
          )}
          <Link
            href="/servers"
            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            Connect server
          </Link>
        </div>
      </div>

      {!activeServer ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <h2 className="text-xl font-semibold">No servers registered</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Connect a local MCP server to discover its tools and inspect metadata and schema risks.
          </p>
          <Link
            href="/servers"
            className="btn-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm"
          >
            Connect MCP Server <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {activeServer.versions.map((version) => (
            <section key={version.id} className="surface-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="font-mono text-base font-semibold">{version.versionName}</h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    {version.tools.length} discovered tools
                  </p>
                </div>
                <StatusBadge value={version.tools.length > 0 ? "ACTIVE" : "PENDING"} />
              </div>

              {version.tools.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface-warm p-5 text-sm text-text-secondary">
                  Run &ldquo;Discover &amp; Scan&rdquo; on the Servers page or launch the demo from
                  Overview to inspect this version&apos;s tools.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {version.tools.map((tool) => {
                    const flags = Array.isArray(tool.staticRiskFlags)
                      ? tool.staticRiskFlags
                      : [];
                    return (
                      <div
                        key={tool.id}
                        className="rounded-2xl border border-border bg-surface-warm p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-base font-semibold">
                            {tool.toolName}
                          </span>
                          <StatusBadge value={flags.length === 0 ? "PASSED" : "FAILED"} />
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                          {tool.description}
                        </p>

                        {flags.length > 0 && (
                          <div className="mt-4 space-y-3">
                            {flags.map((flag, index) => (
                              <div
                                key={`${flag.ruleId}-${index}`}
                                className="rounded-xl border border-border bg-background-elevated p-4 text-sm"
                              >
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <StatusBadge value={flag.severity} />
                                  <span className="font-mono text-xs text-text-muted">
                                    {flag.ruleId}
                                  </span>
                                  <span className="font-semibold text-text-primary">
                                    {flag.title}
                                  </span>
                                </div>
                                <p className="mt-2 leading-relaxed text-text-secondary">
                                  {flag.description}
                                </p>
                                <p className="mt-2 font-mono text-xs leading-relaxed text-peach">
                                  Evidence: {flag.observedEvidence}
                                </p>
                                <p className="mt-1.5 text-sm leading-relaxed text-success">
                                  Fix: {flag.recommendation}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
