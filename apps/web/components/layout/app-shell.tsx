"use client";

import { useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  FileSearch,
  GitCompare,
  LayoutDashboard,
  Menu,
  Plus,
  Server,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/servers", label: "MCP Servers", icon: Server },
  { href: "/analysis", label: "Security Analysis", icon: FileSearch },
  { href: "/campaigns", label: "Campaigns", icon: Activity },
  { href: "/findings", label: "Findings", icon: ShieldAlert },
  { href: "/comparisons", label: "Comparisons", icon: GitCompare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data } = useQuery<{ projects: Array<{ id: string; name: string }> }>({
    queryKey: ["projects"],
    queryFn: async () => (await fetch("/api/projects")).json(),
  });
  const activeProject = data?.projects[0];

  const renderLinks = (onClick?: () => void, variant = "desktop") => (
    <nav aria-label="Main navigation" className="space-y-1.5">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClick}
            className={clsx(
              "relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors",
              active
                ? "text-text-primary"
                : "text-text-secondary hover:bg-white/5 hover:text-text-primary"
            )}
          >
            {active && (
              <motion.span
                layoutId={`nav-active-${variant}`}
                className="absolute inset-0 rounded-xl border border-peach/30 bg-peach-soft"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <Icon
              className={clsx(
                "relative z-10 h-5 w-5 shrink-0",
                active ? "text-peach-strong" : "text-text-muted"
              )}
            />
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen text-text-primary">
      <header className="glass-panel sticky top-0 z-40 flex items-center justify-between px-4 py-3 lg:hidden">
        <Link href="/overview" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral font-mono text-sm font-bold text-background shadow-glow">
            HL
          </div>
          <div>
            <div className="text-base font-semibold leading-none">Hardline</div>
            <div className="mt-1 text-xs text-text-muted leading-none">MCP Security</div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/servers"
            aria-label="Connect MCP Server"
            className="btn-primary inline-flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <Plus className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="btn-secondary inline-flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="glass-panel fixed inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col justify-between p-5"
            >
              <div>
                <div className="mb-6 flex items-center justify-between">
                  <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral font-mono text-sm font-bold text-background shadow-glow">
                      HL
                    </div>
                    <div>
                      <div className="text-base font-semibold leading-none">Hardline</div>
                      <div className="mt-1 text-xs text-text-muted leading-none">MCP Security</div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-xl"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <Link
                  href="/servers"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary mb-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Connect MCP Server
                </Link>

                {renderLinks(() => setMobileOpen(false), "mobile")}
              </div>

              <div className="rounded-xl border border-border bg-surface-warm px-4 py-3 text-xs text-text-secondary">
                <div className="flex items-center gap-2 font-semibold text-text-primary">
                  <span className="h-2.5 w-2.5 rounded-full bg-success shadow-[0_0_12px_rgba(98,215,165,0.7)]" />
                  Defensive Boundary Active
                </div>
                <p className="mt-1.5 leading-relaxed">
                  Local STDIO validation is isolated and secret-stripped.
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex w-full">
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:p-4 xl:w-80">
          <div className="glass-panel flex h-full flex-col justify-between rounded-3xl p-5">
            <div>
              <Link href="/" className="mb-7 flex items-center gap-3 px-1 py-1">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral font-mono text-sm font-bold text-background shadow-glow">
                  HL
                </div>
                <div>
                  <div className="text-base font-semibold leading-none">Hardline</div>
                  <div className="mt-1.5 text-xs text-text-muted leading-none">
                    MCP Security Validation
                  </div>
                </div>
              </Link>

              <div className="mb-5 rounded-2xl border border-border bg-surface px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-text-muted">
                  Workspace
                </div>
                <div className="mt-1.5 truncate text-sm font-semibold">
                  {activeProject?.name ?? "Hardline Security Demo"}
                </div>
              </div>

              <Link
                href="/servers"
                className="btn-primary mb-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
              >
                <Plus className="h-4 w-4" />
                Connect MCP Server
              </Link>

              {renderLinks(undefined, "desktop")}
            </div>

            <div className="rounded-2xl border border-border bg-surface-warm px-4 py-3.5 text-sm">
              <div className="flex items-center gap-2 font-semibold text-text-primary">
                <span className="h-2.5 w-2.5 rounded-full bg-success shadow-[0_0_12px_rgba(98,215,165,0.7)]" />
                Defensive Boundary Active
              </div>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Active checks are isolated to approved local processes and controlled fixtures.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 xl:px-10">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
            className="min-w-0"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
