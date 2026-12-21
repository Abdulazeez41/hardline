# Hardline

**Discover weaknesses. Validate safeguards. Build trustworthy MCP servers.**

Hardline is a defensive security validation, static metadata/schema auditing, and Fireworks AI-assisted remediation workbench for Model Context Protocol (MCP) servers.

---

## Core Capabilities

- **MCP Connection & Tool Discovery (`@modelcontextprotocol/sdk`):** Connects to local STDIO MCP servers under an explicit executable allowlist, user approval, and secret-stripped child environments.
- **Static Metadata Hygiene Scanner:** Flags embedded instruction markup, override phrasing, and overly broad capability language in discovered tool descriptions.
- **JSON Schema Security Analyzer:** Identifies unbounded strings, missing regex/format constraints on path/URL fields, and permissive `additionalProperties`.
- **Safe Controlled-Fixture Validation:** Validates canonical path containment on `VaultNotes MCP` (synthetic in-memory workspace) and local URL-policy allowlisting on `EdgeFetch MCP` (zero outbound network requests).
- **Fireworks AI Remediation & Telemetry:** Uses Fireworks OpenAI-compatible inference (`FIREWORKS_ANALYSIS_MODEL` and `FIREWORKS_JUDGE_MODEL=auto`) with Zod-validated structured outputs and actual returned model/latency/token telemetry.
- **Before-and-After Posture Comparisons & Exports:** Compares `v1-insecure` vs `v2-hardened` validation campaigns and exports Markdown and JSON audit reports.

## Architecture

```text
hardline/
├── apps/web/                 # Next.js 15 App Router UI + REST/SSE API
├── packages/shared/          # Zod schemas & secret redaction
├── packages/database/        # Prisma 6 PostgreSQL schema, migrations & seed
├── packages/mcp-core/        # Official MCP SDK STDIO client & security controls
├── packages/security-engine/ # Metadata scanner, schema analyzer, config reviewer, fixture validator
├── packages/ai/              # Fireworks AI provider, parallel analysis, remediation & report exporter
├── demo/vaultnotes-mcp/      # Synthetic in-memory notes MCP fixture (v1-insecure & v2-hardened)
├── demo/edgefetch-mcp/       # Local URL-policy MCP fixture (v1-insecure & v2-hardened, zero network)
└── tests/                    # Vitest unit & live STDIO integration tests
```

## Quickstart

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env
cp .env.example apps/web/.env.local

# 3. Start PostgreSQL (or use your local instance)
docker compose up -d

# 4. Build all packages & demo fixtures
pnpm build

# 5. Migrate & seed PostgreSQL
pnpm db:migrate
pnpm db:seed

# 6. Start Hardline (http://localhost:3001)
pnpm dev
```

Open [http://localhost:3001/overview](http://localhost:3001/overview) and click **Run VaultNotes Defensive Demo** to execute a live audit of `v1-insecure` vs `v2-hardened` and view the deterministic posture comparison.

## Defensive Security Boundaries

1. Active fixture regression validation runs strictly against locally controlled synthetic fixtures (`isControlledFixture: true`).
2. `VaultNotes MCP` operates purely on a synthetic in-memory workspace and never touches real host files.
3. `EdgeFetch MCP` evaluates URL policies locally and performs zero outbound or internal network calls.
4. Host environment secrets (`DATABASE_URL`, `FIREWORKS_*`, `OPENAI_*`, `ANTHROPIC_*`, `AWS_*`) are stripped from spawned MCP processes.
5. Deterministic findings and AI recommendations remain strictly separated; AI never overrides deterministic validation outcomes.

## Guides

- [MCP Server Connection Guide](docs/MCP_CONNECTION_GUIDE.md) — beginner walkthrough + full technical testing guide for connecting and validating MCP servers.

## Testing

```bash
pnpm typecheck   # Strict TypeScript check across all packages
pnpm test        # Unit + live STDIO MCP integration tests + PostgreSQL verification
pnpm build       # Full monorepo + Next.js production build
```
