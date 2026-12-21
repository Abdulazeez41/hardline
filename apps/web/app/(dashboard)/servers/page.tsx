"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plug, Plus, Server, Unplug } from "lucide-react";
import { useState } from "react";
import { ConnectServerDialog } from "@/components/servers/connect-server-dialog";
import { StatusBadge } from "@/components/shared/status-badge";

interface ServerItem {
  id: string;
  name: string;
  description: string;
  transportType: string;
  status: string;
  lastConnectedAt: string | null;
  versions: Array<{
    id: string;
    versionName: string;
    description: string;
    tools: Array<{ id: string; toolName: string; staticRiskFlags: unknown[] }>;
  }>;
}

export default function ServersPage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);

  const { data, isLoading } = useQuery<{ servers: ServerItem[] }>({
    queryKey: ["servers"],
    queryFn: async () => (await fetch("/api/servers")).json(),
  });

  const connectMut = useMutation({
    mutationFn: async (input: { serverId: string; versionId: string }) => {
      const res = await fetch(`/api/servers/${input.serverId}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId: input.versionId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Connect failed");
      return json;
    },
    onSuccess: (res) => {
      setNotice(`Connected to ${res.versionName} and scanned ${res.tools?.length ?? 0} tools.`);
      qc.invalidateQueries({ queryKey: ["servers"] });
    },
    onError: (err: Error) => setNotice(`Error: ${err.message}`),
  });

  const disconnectMut = useMutation({
    mutationFn: async (serverId: string) => {
      await fetch(`/api/servers/${serverId}/disconnect`, { method: "POST" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["servers"] }),
  });

  const servers = data?.servers ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
            MCP registry
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">MCP Servers</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-secondary">
            Connect local STDIO MCP servers to discover tools, inspect schemas, and run real-time
            defensive analysis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConnectOpen(true)}
          className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
        >
          <Plus className="h-4 w-4" />
          Connect MCP Server
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            notice.startsWith("Error:") ? "alert-danger" : "alert-success"
          }`}
        >
          {notice}
        </div>
      )}

      {isLoading ? (
        <div className="surface-card rounded-3xl p-10 text-base text-text-muted">
          Loading servers…
        </div>
      ) : servers.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-peach-soft text-peach">
            <Server className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-semibold">No MCP servers connected</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Register a local MCP server and Hardline will connect over STDIO, discover its tools,
            and run the deterministic security scan.
          </p>
          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="btn-primary mt-5 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
          >
            <Plus className="h-4 w-4" />
            Connect MCP Server
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {servers.map((server) => (
            <div key={server.id} className="surface-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-semibold tracking-tight">{server.name}</h2>
                    <StatusBadge value={server.status} />
                    <span className="rounded-lg border border-border bg-surface-warm px-2.5 py-1 font-mono text-xs text-text-secondary">
                      {server.transportType}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    {server.description || "No description provided."}
                  </p>
                </div>

                {server.status === "CONNECTED" && (
                  <button
                    type="button"
                    onClick={() => disconnectMut.mutate(server.id)}
                    disabled={disconnectMut.isPending}
                    className="btn-secondary inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
                  >
                    {disconnectMut.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Unplug className="h-4 w-4" />
                    )}
                    Disconnect
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {server.versions.map((ver) => {
                  const flagCount = ver.tools.reduce(
                    (sum, t) =>
                      sum + (Array.isArray(t.staticRiskFlags) ? t.staticRiskFlags.length : 0),
                    0
                  );
                  return (
                    <div
                      key={ver.id}
                      className="rounded-2xl border border-border bg-surface-warm p-4 transition-colors hover:border-peach/35"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-sm font-semibold">{ver.versionName}</span>
                        <button
                          type="button"
                          disabled={connectMut.isPending}
                          onClick={() =>
                            connectMut.mutate({ serverId: server.id, versionId: ver.id })
                          }
                          className="btn-primary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm disabled:opacity-60"
                        >
                          {connectMut.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plug className="h-4 w-4" />
                          )}
                          Discover &amp; Scan
                        </button>
                      </div>
                      <p className="mt-2 text-sm text-text-secondary">{ver.description}</p>
                      <div className="mt-3 font-mono text-xs text-text-muted">
                        {ver.tools.length} tools discovered · {flagCount} static risk flags
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConnectServerDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        onConnected={({ name, toolCount }) => {
          setNotice(`Connected to ${name} and discovered ${toolCount} tools.`);
        }}
      />
    </div>
  );
}
