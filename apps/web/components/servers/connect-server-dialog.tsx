"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Loader2, Plus, Server, X } from "lucide-react";
import { useEffect, useState } from "react";

const EMPTY_PROJECTS: Array<{ id: string; name: string }> = [];

interface ConnectServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnected?: (result: { name: string; toolCount: number }) => void;
}

function parseArgs(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseEnv(value: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of value.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator <= 0) {
      throw new Error("Invalid environment line. Use KEY=VALUE format.");
    }
    const key = trimmed.slice(0, separator).trim();
    const envValue = trimmed.slice(separator + 1);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      throw new Error("Invalid environment variable name.");
    }
    env[key] = envValue;
  }
  return env;
}

export function ConnectServerDialog({
  open,
  onOpenChange,
  onConnected,
}: ConnectServerDialogProps) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [command, setCommand] = useState("");
  const [argsText, setArgsText] = useState("");
  const [cwd, setCwd] = useState("");
  const [timeoutMs, setTimeoutMs] = useState("10000");
  const [envText, setEnvText] = useState("");
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState("");

  const { data: projectsData } = useQuery<{
    projects: Array<{ id: string; name: string }>;
  }>({
    queryKey: ["projects"],
    queryFn: async () => (await fetch("/api/projects")).json(),
  });

  const projects = projectsData?.projects ?? EMPTY_PROJECTS;

  useEffect(() => {
    if (!projectId && projects[0]?.id) {
      setProjectId(projects[0].id);
    }
  }, [projectId, projects]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setCommand("");
    setArgsText("");
    setCwd("");
    setTimeoutMs("10000");
    setEnvText("");
    setApproved(false);
    setError(null);
  };

  const connectMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Server name is required.");
      if (!command.trim()) throw new Error("Executable command is required.");
      if (!approved) {
        throw new Error("Approve local executable launch before connecting.");
      }

      const args = parseArgs(argsText);
      const env = parseEnv(envText);

      let targetProjectId = projectId || projects[0]?.id;
      if (!targetProjectId) {
        const projectRes = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "My MCP Workspace",
            description: "Created from Connect MCP Server",
          }),
        });
        const projectJson = await projectRes.json();
        if (!projectRes.ok) {
          throw new Error(projectJson.error ?? "Could not create workspace.");
        }
        targetProjectId = projectJson.project.id as string;
      }

      const createRes = await fetch("/api/servers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: targetProjectId,
          name: name.trim(),
          description: description.trim(),
          transportType: "STDIO",
          versionName: "v1.0.0",
          connectionConfig: {
            command: command.trim(),
            args,
            cwd: cwd.trim() || undefined,
            timeoutMs: Math.min(60000, Math.max(1000, Number(timeoutMs) || 10000)),
            approvedByUser: true,
            isControlledFixture: false,
            env: {},
          },
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok) {
        throw new Error(created.error ?? "Could not register MCP server.");
      }

      const server = created.server as {
        id: string;
        versions?: Array<{ id: string }>;
      };
      const versionId = server.versions?.[0]?.id;
      if (!versionId) {
        throw new Error("Server version was not created.");
      }

      const connectRes = await fetch(`/api/servers/${server.id}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          ...(Object.keys(env).length > 0
            ? { connectionConfig: { env } }
            : {}),
        }),
      });
      const connected = await connectRes.json();
      if (!connectRes.ok) {
        throw new Error(
          connected.error ??
            "Server registered, but the connection and tool scan failed."
        );
      }

      return {
        name: name.trim(),
        toolCount: Array.isArray(connected.tools) ? connected.tools.length : 0,
      };
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["servers"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      onConnected?.(result);
      onOpenChange(false);
      resetForm();
    },
    onError: (err: Error) => {
      setError(err.message);
      qc.invalidateQueries({ queryKey: ["servers"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !connectMutation.isPending) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange, connectMutation.isPending]);

  const canSubmit =
    approved &&
    Boolean(name.trim()) &&
    Boolean(command.trim()) &&
    !connectMutation.isPending;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!connectMutation.isPending) onOpenChange(false);
            }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="connect-server-title"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="glass-panel relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-5 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-peach-soft text-peach">
                  <Server className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="connect-server-title" className="text-xl font-semibold tracking-tight">
                    Connect MCP Server
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    Register a local STDIO server, discover its tools, and run the defensive scan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                disabled={connectMutation.isPending}
                aria-label="Close connect server dialog"
                className="btn-secondary inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="mt-6 space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                setError(null);
                connectMutation.mutate();
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="block text-sm font-medium">Server name</span>
                  <input
                    autoFocus
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="My MCP Server"
                    className="input-surface w-full rounded-xl px-3.5 py-3 text-sm"
                    disabled={connectMutation.isPending}
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-medium">Workspace</span>
                  {projects.length > 0 ? (
                    <select
                      value={projectId}
                      onChange={(event) => setProjectId(event.target.value)}
                      className="input-surface w-full rounded-xl px-3.5 py-3 text-sm"
                      disabled={connectMutation.isPending}
                    >
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="input-surface rounded-xl px-3.5 py-3 text-sm text-text-muted">
                      A workspace will be created automatically.
                    </div>
                  )}
                </label>
              </div>

              <label className="block space-y-2">
                <span className="block text-sm font-medium">Description</span>
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What does this MCP server expose?"
                  className="input-surface w-full rounded-xl px-3.5 py-3 text-sm"
                  disabled={connectMutation.isPending}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_140px]">
                <label className="space-y-2">
                  <span className="block text-sm font-medium">Executable command</span>
                  <input
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    placeholder="node"
                    className="input-surface w-full rounded-xl px-3.5 py-3 font-mono text-sm"
                    disabled={connectMutation.isPending}
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-medium">Working directory</span>
                  <input
                    value={cwd}
                    onChange={(event) => setCwd(event.target.value)}
                    placeholder="/path/to/server"
                    className="input-surface w-full rounded-xl px-3.5 py-3 font-mono text-sm"
                    disabled={connectMutation.isPending}
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-medium">Timeout (ms)</span>
                  <input
                    type="number"
                    min={1000}
                    max={60000}
                    value={timeoutMs}
                    onChange={(event) => setTimeoutMs(event.target.value)}
                    className="input-surface w-full rounded-xl px-3.5 py-3 font-mono text-sm"
                    disabled={connectMutation.isPending}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="block text-sm font-medium">Arguments</span>
                  <textarea
                    value={argsText}
                    onChange={(event) => setArgsText(event.target.value)}
                    placeholder={"/path/to/server.js\n--stdio"}
                    rows={4}
                    className="input-surface w-full resize-y rounded-xl px-3.5 py-3 font-mono text-sm"
                    disabled={connectMutation.isPending}
                  />
                  <span className="block text-xs text-text-muted">
                    One argument per line.
                  </span>
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-medium">Environment variables</span>
                  <textarea
                    value={envText}
                    onChange={(event) => setEnvText(event.target.value)}
                    placeholder={"LOG_LEVEL=info\n# KEY=VALUE"}
                    rows={4}
                    className="input-surface w-full resize-y rounded-xl px-3.5 py-3 font-mono text-sm"
                    disabled={connectMutation.isPending}
                  />
                  <span className="block text-xs text-text-muted">
                    Used only for this connection and not stored in the database.
                  </span>
                </label>
              </div>

              <div className="rounded-2xl border border-border bg-surface-warm px-4 py-3 text-sm text-text-secondary">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-peach" />
                  <p>
                    Local STDIO execution requires an approved executable from the configured
                    allowlist. Default allowed commands include{" "}
                    <code className="font-mono text-text-primary">node</code>,{" "}
                    <code className="font-mono text-text-primary">npx</code>,{" "}
                    <code className="font-mono text-text-primary">tsx</code>,{" "}
                    <code className="font-mono text-text-primary">python3</code>, and{" "}
                    <code className="font-mono text-text-primary">uvx</code>.
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-border bg-white/[0.03] px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(event) => setApproved(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--coral)]"
                  disabled={connectMutation.isPending}
                />
                <span className="text-text-secondary">
                  I approve launching this local executable and allow Hardline to discover and
                  scan its MCP tools.
                </span>
              </label>

              {error && (
                <div className="alert-danger rounded-xl border px-4 py-3 text-sm">
                  {error}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  disabled={connectMutation.isPending}
                  className="btn-secondary inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {connectMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Connecting &amp; Scanning…
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Connect &amp; Scan
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
