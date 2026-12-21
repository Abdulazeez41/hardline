import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  GitCompare,
  Play,
  Plus,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { TrustCore } from "@/components/visuals/trust-core";

const FLOW = [
  { label: "Connect", detail: "Register a local MCP server" },
  { label: "Discover", detail: "Index tools and schemas" },
  { label: "Validate", detail: "Run defensive checks" },
  { label: "Remediate", detail: "Review AI-assisted fixes" },
];

const CAPABILITIES = [
  {
    icon: FileSearch,
    title: "Static Metadata & Schema Audit",
    body: "Flag embedded instruction tags, missing maxLength bounds, and unconstrained path or URL fields deterministically.",
  },
  {
    icon: ShieldCheck,
    title: "Safe Fixture Validation",
    body: "Verify canonical workspace path containment and local URL allowlist policies on synthetic educational fixtures.",
  },
  {
    icon: Sparkles,
    title: "Fireworks AI Remediation",
    body: "Generate Zod-validated root-cause explanations and reviewable defensive TypeScript or Schema patches.",
  },
  {
    icon: GitCompare,
    title: "Posture Comparisons",
    body: "Compare insecure vs. hardened server versions side by side and export Markdown or JSON audit reports.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen text-text-primary">
      <header className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-2xl">
        <div className="flex w-full items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8 xl:px-12">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral font-mono text-sm font-bold text-background shadow-glow">
              HL
            </div>
            <div>
              <span className="block text-base font-semibold leading-none tracking-tight">
                Hardline
              </span>
              <span className="mt-1 block text-xs text-text-muted leading-none">
                MCP trust workbench
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-text-secondary md:flex">
            <Link href="/overview" className="transition-colors hover:text-text-primary">
              Overview
            </Link>
            <Link href="/servers" className="transition-colors hover:text-text-primary">
              Servers
            </Link>
            <Link href="/analysis" className="transition-colors hover:text-text-primary">
              Analysis
            </Link>
            <Link href="/campaigns" className="transition-colors hover:text-text-primary">
              Campaigns
            </Link>
          </nav>

          <Link
            href="/overview"
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            Open Hardline <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="w-full px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-16 xl:px-12">
        <section className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-peach/30 bg-peach-soft px-4 py-1.5 text-xs font-semibold text-peach">
              <ShieldCheck className="h-4 w-4" />
              Discover weaknesses · Validate safeguards · Build trustworthy MCP servers
            </div>

            <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.04em] sm:text-5xl lg:text-6xl">
              Make every <span className="text-gradient">MCP integration</span> more trustworthy.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-lg">
              Hardline gives you one clear flow: connect an MCP server, inspect its tools,
              validate defensive controls, and review remediation guidance without losing
              sight of the deterministic evidence.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/servers"
                className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm"
              >
                <Plus className="h-4 w-4" />
                Connect MCP Server
              </Link>
              <Link
                href="/overview"
                className="btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm"
              >
                <Play className="h-4 w-4" />
                Explore the Platform
              </Link>
            </div>

            <div className="mt-9 grid gap-3 sm:grid-cols-2">
              {FLOW.map((step, index) => (
                <div
                  key={step.label}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-white/[0.03] px-4 py-3"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-peach/30 bg-peach-soft font-mono text-xs font-bold text-peach">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{step.label}</div>
                    <div className="truncate text-xs text-text-muted">{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative min-w-0">
            <div className="glass-panel rounded-[2rem] p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between px-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted">
                    Trust flow
                  </div>
                  <div className="mt-1 text-base font-semibold">One source of truth</div>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-success/25 bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  Live posture
                </span>
              </div>
              <TrustCore />
              <div className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-text-muted">
                <ScanSearch className="h-4 w-4 text-peach" />
                Hover and press the core to explore the flow.
              </div>
            </div>
          </div>
        </section>

        <section className="mt-20">
          <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-peach">
                Platform capabilities
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Evidence first. AI as an advisor.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-text-secondary">
              Deterministic checks stay separate from AI recommendations so you can see exactly
              what was observed, what was validated, and what needs review.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CAPABILITIES.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="surface-card group rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 hover:border-peach/40 hover:shadow-glow"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-peach-soft text-peach transition-transform duration-300 group-hover:scale-105">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">{card.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="glass-panel mt-16 rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted">
                Included local demo
              </div>
              <h2 className="mt-1.5 text-xl font-semibold">VaultNotes MCP · v1-insecure → v2-hardened</h2>
            </div>
            <span className="inline-flex items-center gap-2 self-start rounded-full border border-success/25 bg-success/10 px-3 py-1 text-xs font-semibold text-success sm:self-auto">
              <CheckCircle2 className="h-4 w-4" /> Deterministic fixture
            </span>
          </div>
          <p className="mt-4 max-w-4xl text-sm leading-relaxed text-text-secondary">
            Hardline ships with local synthetic fixtures for <strong>VaultNotes MCP</strong>{" "}
            (path containment, schema bounds, metadata hygiene) and <strong>EdgeFetch MCP</strong>{" "}
            (local URL scheme and host allowlist validation with zero outbound network requests).
            Connect your own local MCP server at any time to run the same flow against real tools.
          </p>
        </section>
      </main>
    </div>
  );
}
