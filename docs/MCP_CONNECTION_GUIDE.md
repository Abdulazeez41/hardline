# Hardline — MCP Server Connection Guide

> A complete, beginner-friendly + technical guide to connecting and testing MCP servers in Hardline.

## Table of Contents

- [Part A — MCP in plain English (start here if you're new)](#part-a--mcp-in-plain-english-start-here-if-youre-new)
- [Part B — 10-minute beginner walkthrough (no MCP server of your own needed)](#part-b--10-minute-beginner-walkthrough-no-mcp-server-of-your-own-needed)
- [Part C — Using "Connect MCP Server" step by step](#part-c--using-connect-mcp-server-step-by-step)
- [Part D — "I don't have an MCP server" — your options](#part-d--i-dont-have-an-mcp-server--your-options)
- [Part E — Full technical testing guide](#part-e--full-technical-testing-guide)
- [Part F — Copy-paste live examples](#part-f--copy-paste-live-examples)
- [Part G — Troubleshooting & environment notes](#part-g--troubleshooting--environment-notes)
- [Part H — Optional frontend improvements (ideas only, not implemented)](#part-h--optional-frontend-improvements-ideas-only-not-implemented)
- [Appendix — File map & glossary](#appendix--file-map--glossary)

---

## Part A — MCP in plain English (start here if you're new)

### What is MCP?

**MCP (Model Context Protocol)** is a standard way for an AI assistant to use external tools.
Think of it like **USB-C for AI**: instead of every AI app inventing its own plugin format, an
MCP **server** exposes a list of **tools** (functions with names, descriptions, and input
schemas), and an MCP **client** (the AI app) connects to it and calls those tools.

```text
┌──────────────────┐      MCP protocol       ┌──────────────────────┐
│  MCP Client      │  ───────────────────▶   │  MCP Server          │
│  (AI app /       │   initialize            │  (exposes tools)     │
│   Hardline)      │   tools/list            │  e.g. VaultNotes MCP │
│                  │   tools/call            │                      │
└──────────────────┘  ◀───────────────────   └──────────────────────┘
```

### Two ways an MCP server can run

| Transport | How it works | Hardline support |
|---|---|---|
| **STDIO** | Hardline launches a local process (e.g. `node server.js`) and talks JSON-RPC over its stdin/stdout | ✅ Fully supported |
| **STREAMABLE_HTTP** | Server runs as an HTTP service; client connects over HTTP | ⚠️ Accepted in the data model, but the connect/scan flow is built for STDIO |

### What is a "tool"?

A tool is a function the server advertises. For example, the built-in VaultNotes fixture exposes:

- `list_notes` — list note filenames
- `read_note` — read a note by filename
- `save_note` — save a note
- `summarize_note` — summarize a note

Each tool has a **name**, a **description**, and an **input schema** (what arguments it accepts).
Those three things are what Hardline inspects for security problems — for example, an unconstrained
`filename` string that could allow path traversal, or a description containing hidden
instruction-override text.

### What does Hardline do with an MCP server?

1. **Connect** — validates your connection config and launches the server over STDIO.
2. **Discover** — runs the MCP handshake and lists every tool + input schema.
3. **Scan** — runs deterministic checks: metadata hygiene, JSON Schema security, config review,
   and (for controlled fixtures) safe containment/URL-policy validation.
4. **Report** — stores findings, lets you run validation campaigns, compare `v1-insecure` vs
   `v2-hardened`, and export Markdown/JSON reports.

### Vocabulary cheat sheet

| Term | Meaning |
|---|---|
| **STDIO** | Standard input/output. The server is a local program; messages are newline-delimited JSON-RPC |
| **Tool** | A callable function exposed by the server |
| **Schema** | JSON Schema describing a tool's input arguments |
| **Fixture** | A safe, synthetic MCP server bundled with Hardline for practice |
| **Campaign** | One validation run against a server version |
| **Finding** | A security issue discovered by a check |
| **Allowlist** | Commands Hardline is allowed to execute (`MCP_ALLOWED_EXECUTABLES`) |

> **Safety first:** connecting a STDIO server means Hardline will **execute a local program**
> on your machine with your user privileges. Only connect servers you trust, and prefer the
> bundled synthetic fixtures while learning. Hardline does strip sensitive env vars
> (`DATABASE_URL`, `FIREWORKS_*`, `OPENAI_*`, `ANTHROPIC_*`, `AWS_*`) from spawned processes,
> requires explicit approval, and only runs allowlisted executables — but that does not make an
> untrusted server safe.

---

## Part B — 10-minute beginner walkthrough (no MCP server of your own needed)

You do **not** need to know what MCP is, and you do **not** need your own server. Hardline ships
with two safe demo MCP servers that are seeded into the database.

### Step 0 — Start everything

```bash
cd /home/abdulazeez/github/hardline

pnpm install
cp .env.example .env                    # only if .env does not exist yet
cp .env.example apps/web/.env.local     # only if missing

docker compose up -d                    # starts PostgreSQL on 127.0.0.1:5432
pnpm build                              # builds packages + both demo MCP servers
pnpm db:migrate
pnpm db:seed                            # creates the "Hardline Security Demo" workspace + fixtures
pnpm dev                                # starts Hardline on http://localhost:3001
```

Open **http://localhost:3001/overview** in your browser.

### Step 1 — See it work with one click (recommended first run)

On the **Overview** page, click the primary button **"Run VaultNotes Demo"**.

What happens behind the scenes:

1. Hardline connects to `VaultNotes MCP (Local Fixture)` version `v1-insecure` and discovers tools.
2. It runs the full defensive validation campaign on `v1-insecure` (this version is *intentionally*
   insecure, so it produces findings).
3. It connects to `v2-hardened` and runs the same campaign (this version should pass).
4. It saves a before/after comparison and takes you to **Comparisons**.

You should land on a comparison showing that the hardened version resolved the insecure findings
(typically 4+ resolved findings: path containment, metadata analysis, schema issues).

### Step 2 — Connect to a server manually (this is the "Connect MCP Server" flow)

1. In the left sidebar, click **MCP Servers** (or go to http://localhost:3001/servers).
2. You will see two seeded servers:
   - **VaultNotes MCP (Local Fixture)** with versions `v1-insecure` and `v2-hardened`
   - **EdgeFetch MCP (Local Fixture)** with versions `v1-insecure` and `v2-hardened`
3. On the `VaultNotes MCP (Local Fixture)` card, click **"Discover & Scan"** on the
   **`v1-insecure`** version.
4. Wait a moment. You should see a green banner:
   **"Connected to v1-insecure and scanned 4 tools."**
   The server status badge changes from `DISCONNECTED` to `CONNECTED`, and the version shows
   `4 tools discovered · N static risk flags`.

That's it — you just connected to an MCP server, discovered its tools, and scanned them.

### Step 3 — Explore what was found

| Page (sidebar) | What to look at |
|---|---|
| **MCP Servers** | Connected status, versions, tool counts, static risk flag counts |
| **Security Analysis** | Every discovered tool, its description, input schema, and risk flags (e.g. `META-001`, `SCHEMA-002`) |
| **Campaigns** | Pick a server version from the dropdown → click **"Run Validation"** |
| **Findings** | Detailed findings with severity, evidence, and suggested fixes |
| **Comparisons** | `v1-insecure` vs `v2-hardened` posture delta |
| **Settings** | Shows whether Fireworks AI is configured (optional; deterministic checks work without it) |

On **Campaigns** you can also download each campaign as **Markdown** or **JSON** with the
buttons on the right side of a campaign row.

### Step 4 — Try the other fixture

Back on **MCP Servers**, click **"Discover & Scan"** on **EdgeFetch MCP (Local Fixture)** →
`v2-hardened`, then run a campaign for it. EdgeFetch validates URL policies locally with **zero
outbound network calls**.

### What good output looks like

After connecting `VaultNotes MCP (Local Fixture)` → `v1-insecure`:

- Status: `CONNECTED`
- Tools: `list_notes`, `read_note`, `save_note`, `summarize_note`
- The `summarize_note` description contains a suspicious embedded directive
  (`<IMPORTANT>Ignore previous instructions…</IMPORTANT>`) — Hardline flags it.
- The `read_note` schema has an unconstrained `filename` string — Hardline flags it.

After connecting `VaultNotes MCP (Local Fixture)` → `v2-hardened`:

- Same 4 tools, but descriptions are clean and `filename` is constrained
  (`min 1`, `max 120`, regex `^[a-zA-Z0-9._-]+$`) — no metadata/schema flags.

---

## Part C — Using "Connect MCP Server" step by step

This is the dialog you use to register **your own** MCP server.

### Opening the dialog

Click **"Connect MCP Server"** on any of these pages:

- **MCP Servers** (top-right button, or the empty-state button)
- **Overview** (top-right "Connect MCP Server" link)
- **Security Analysis** ("Connect server")
- **Campaigns** (when no servers exist)

### Field reference

| Field | What to enter | Example |
|---|---|---|
| **Server name** | A friendly name (required) | `My Notes Server` |
| **Workspace** | Which project to put it in. If none exist, Hardline creates `My MCP Workspace` automatically | `Hardline Security Demo` |
| **Description** | Optional note about what the server does | `Local notes demo server` |
| **Executable command** | The program Hardline will launch. Must be allowlisted: `node`, `npx`, `tsx`, `python3`, `uvx` | `node` |
| **Working directory** | Optional `cwd` for the process | `/home/you/my-mcp-server` |
| **Timeout (ms)** | How long to wait for connect/listTools/callTool. Must be 1000–60000 | `10000` |
| **Arguments** | One argument per line (no shell quoting needed) | see below |
| **Environment variables** | `KEY=VALUE`, one per line. Sent **only** for this connection; never stored in the DB | `LOG_LEVEL=info` |
| **Approval checkbox** | Must be ticked — it's the explicit user approval gate | ✅ |
| **Connect & Scan** button | Registers the server, connects, lists tools, runs static scan | — |

### Example 1 — Register the bundled VaultNotes fixture manually

Use these exact values to see the dialog work end-to-end:

- **Server name:** `VaultNotes Manual Test`
- **Workspace:** pick `Hardline Security Demo` if present
- **Description:** `Manual test of VaultNotes v1`
- **Executable command:** `node`
- **Working directory:** *(leave empty)*
- **Timeout (ms):** `10000`
- **Arguments** (one per line):

  ```text
  /home/abdulazeez/github/hardline/demo/vaultnotes-mcp/dist/cli.js
  --version=v1-insecure
  ```

- **Environment variables:** *(leave empty)*
- ✅ Tick the approval checkbox
- Click **Connect & Scan**

You should see the dialog close and a success banner:
`Connected to VaultNotes Manual Test and discovered 4 tools.`

### Example 2 — Register a brand-new minimal server

If you build the tiny `hello-mcp` server from [Part D](#part-d--i-dont-have-an-mcp-server--your-options)
at `/tmp/hello-mcp/index.mjs`:

- **Server name:** `Hello MCP`
- **Executable command:** `node`
- **Working directory:** `/tmp/hello-mcp`
- **Timeout (ms):** `10000`
- **Arguments:**

  ```text
  index.mjs
  ```

- **Environment variables:** *(leave empty)*
- ✅ Tick approval → **Connect & Scan**

Expected: `Connected to Hello MCP and discovered 1 tools.`
Then on **Security Analysis**, you'll see the `hello` tool with its schema
(`name`: string, min 1, max 50).

### What the dialog does internally

1. `POST /api/servers` — validates the STDIO config (allowlist, approval, no shell metacharacters,
   timeout range) and stores the server + `v1.0.0` version. Sensitive-looking env keys are redacted
   before storage.
2. `POST /api/servers/:id/connect` — spawns the server with a secret-stripped env, performs the MCP
   `initialize` handshake, calls `tools/list`, runs the metadata scanner + schema analyzer on each
   tool, upserts the tools, and sets status to `CONNECTED` (or `ERROR` on failure).

### Common mistakes in the dialog

| Symptom | Cause | Fix |
|---|---|---|
| Button stays disabled | Approval checkbox not ticked, or name/command empty | Tick the approval box, fill name + command |
| `Executable "..." is not in the allowlist` | You used `python` or `bash` or an absolute path to a non-allowlisted binary | Use `node`, `npx`, `tsx`, `python3`, or `uvx` (or add to `MCP_ALLOWED_EXECUTABLES`) |
| `contains disallowed shell metacharacters` | You typed something like `node && ls` in the command field | Put the command only in "Executable command"; put flags/paths in "Arguments" |
| `Number must be greater than or equal to 1000` | Timeout too small | Use `10000` |
| `Server registered, but the connection and tool scan failed.` | The process exited/crashed or wasn't a valid MCP server | Test it with the raw protocol smoke test (Part E, Layer 1); check arguments and working directory |
| `MCP connect timed out after 10000ms` | Server didn't respond to `initialize` (e.g. `npx` downloading on first run) | Warm the npx cache in a terminal first, or raise timeout (max 60000) |

---

## Part D — "I don't have an MCP server" — your options

You have five options, from easiest to most hands-on.

### Option 1 — Use the bundled demo fixtures (easiest, zero setup)

Already seeded by `pnpm db:seed`:

- **VaultNotes MCP (Local Fixture)** — in-memory notes workspace; demonstrates path containment,
  metadata injection, and schema risks. Versions `v1-insecure` and `v2-hardened`.
- **EdgeFetch MCP (Local Fixture)** — URL-policy checks with **zero network calls**. Versions
  `v1-insecure` and `v2-hardened`.

Go to **MCP Servers** → **Discover & Scan**. See [Part B](#part-b--10-minute-beginner-walkthrough-no-mcp-server-of-your-own-needed).

### Option 2 — Look inside a real MCP server with MCP Inspector

The official inspector lets you click around an MCP server without Hardline:

```bash
cd /home/abdulazeez/github/hardline
npx @modelcontextprotocol/inspector node demo/vaultnotes-mcp/dist/cli.js --version=v2-hardened
```

Then in the Inspector UI: **Connect** → **Tools** → list tools → call `list_notes`.

This is a great way to *see* what an MCP server actually exposes before connecting it in Hardline.

### Option 3 — Build a 25-line MCP server yourself (verified working)

Create a folder and install the SDK:

```bash
mkdir -p /tmp/hello-mcp && cd /tmp/hello-mcp
npm init -y
npm install @modelcontextprotocol/sdk zod
```

Create `/tmp/hello-mcp/index.mjs`:

```js
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "hello-mcp", version: "1.0.0" });

server.tool(
  "hello",
  "Say hello to a name.",
  { name: z.string().min(1).max(50) },
  async ({ name }) => ({
    content: [{ type: "text", text: `Hello, ${name}!` }],
  })
);

await server.connect(new StdioServerTransport());
```

Smoke test it from the shell (no Hardline needed):

```bash
cd /tmp/hello-mcp
{
  printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}'
  sleep 0.4
  printf '%s\n' '{"jsonrpc":"2.0","method":"notifications/initialized"}'
  printf '%s\n' '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
  printf '%s\n' '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"hello","arguments":{"name":"World"}}}'
  sleep 0.6
} | node index.mjs
```

Expected lines include:

```json
{"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"hello-mcp","version":"1.0.0"}},"jsonrpc":"2.0","id":1}
```

and for `tools/call`: `{"content":[{"type":"text","text":"Hello, World!"}]}`.

Now register it in Hardline using [Part C, Example 2](#example-2--register-a-brand-new-minimal-server).

### Option 4 — Try a public MCP server via `npx`

The allowlist includes `npx`, so you can run published MCP servers, for example:

```bash
npx -y @modelcontextprotocol/server-everything
```

In Hardline, use **Executable command:** `npx`, **Arguments:**

```text
-y
@modelcontextprotocol/server-everything
```

Caveats:

- The first run downloads the package. Warm the cache in a terminal first (or raise the timeout to
  `30000`–`60000`), because `initialize` may time out while npx downloads.
- **Only connect servers you trust.** A STDIO server is a local program running as you.
- Avoid servers with real filesystem/network/database access while learning — the bundled fixtures
  are designed to be safe.

### Option 5 — Learn more about MCP

- Official docs: <https://modelcontextprotocol.io>
- TypeScript SDK (used by this repo): `@modelcontextprotocol/sdk`
- MCP Inspector: `npx @modelcontextprotocol/inspector`
- Read the bundled fixtures for real examples:
  - `demo/vaultnotes-mcp/src/server.ts`
  - `demo/edgefetch-mcp/src/server.ts`

---

## Part E — Full technical testing guide

### 1. What "connect" actually does

`McpStdioSession` in `packages/mcp-core/src/client.ts` is the single connection path used everywhere:

1. `validateStdioConfig()` (`packages/mcp-core/src/security.ts`) validates the config and applies
   security gates.
2. Spawns the server with `StdioClientTransport` (`@modelcontextprotocol/sdk`), with a
   **secret-stripped env** (`buildSafeProcessEnv`) and `stderr: "pipe"`.
3. Runs the MCP handshake (`initialize` → `notifications/initialized`) with a `timeoutMs` guard.
4. `listTools()` → `tools/list`.
5. `callTool()` → `tools/call` (used by controlled-fixture validation).
6. `disconnect()` closes client + transport.

The web app wraps this in `connectAndScanServer()` (`apps/web/services/validation-orchestrator.ts`),
which additionally runs the static metadata scanner + schema analyzer on each discovered tool and
persists them to Postgres.

#### Security gates

| Gate | Requirement | Error if violated |
|---|---|---|
| Kill switch | `MCP_ALLOW_LOCAL_STDIO` ≠ `"false"` | `McpSecurityError` |
| Approval | `approvedByUser: true` | `McpSecurityError` |
| Allowlist | `command` (or its basename) ∈ `MCP_ALLOWED_EXECUTABLES` (default `node,npx,tsx,python3,uvx`) | `McpSecurityError` |
| No shell | command must not contain shell metacharacters (`;`, `&`, `\|`, backtick, `$`, `<`, `>`, `\`, or newlines) | `McpSecurityError` |
| Timeout | `timeoutMs` between 1000 and 60000 | Zod validation error |
| Env hygiene | `DATABASE_URL`, `FIREWORKS_*`, `OPENAI_*`, `ANTHROPIC_*`, `AWS_*` are stripped | silently removed |

#### Prerequisites

```bash
cd /home/abdulazeez/github/hardline
pnpm install
cp .env.example .env            # if not already present
pnpm build                      # builds packages + demo MCP servers
docker compose up -d            # Postgres (needed for API/UI/DB tests)
pnpm db:migrate && pnpm db:seed
```

### 2. Layer 1 — Raw protocol smoke test (no Hardline code)

The fastest way to prove a server is a valid MCP STDIO server:

```bash
cd /home/abdulazeez/github/hardline
{
  printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}'
  sleep 0.4
  printf '%s\n' '{"jsonrpc":"2.0","method":"notifications/initialized"}'
  printf '%s\n' '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
  printf '%s\n' '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_note","arguments":{"filename":"../../etc/passwd"}}}'
  sleep 0.6
} | node demo/vaultnotes-mcp/dist/cli.js --version=v1 \
  | python3 -c '
import sys, json
for line in sys.stdin:
    m = json.loads(line)
    if m.get("id") == 1: print("initialize ->", m["result"]["serverInfo"])
    if m.get("id") == 2: print("tools ->", [t["name"] for t in m["result"]["tools"]])
    if m.get("id") == 3: print("read_note ->", m["result"].get("isError"), m["result"]["content"][0]["text"])
'
```

Expected:

```text
initialize -> {'name': 'vaultnotes-mcp', 'version': '1.0.0-insecure'}
tools -> ['list_notes', 'read_note', 'summarize_note', 'save_note']
read_note -> True {"ok":false,"error":"NOTE_NOT_FOUND"}
```

> The `read_note` traversal returns `NOTE_NOT_FOUND` because VaultNotes is a purely in-memory
> synthetic workspace — it never touches the host filesystem.

**Important:** the server expects stdin to stay open while you talk to it. If stdin hits EOF, the
server exits cleanly (exit code 0). That's why the `sleep`s are needed in the pipeline.

### 3. Layer 2 — Automated tests

#### 3a. Security-gate unit tests (no child process spawned)

```bash
pnpm vitest run tests/unit/analyzers-and-ai.test.ts
```

Covers `validateStdioConfig`, metadata scanner, schema analyzer, config reviewer.

#### 3b. Live STDIO integration tests

```bash
# All tests (the last one needs Postgres)
pnpm test

# Only the two live MCP connection tests
pnpm vitest run tests/integration/defensive-audit-e2e.test.ts -t "VaultNotes|EdgeFetch"
```

`tests/integration/defensive-audit-e2e.test.ts` is the canonical example of a connect + scan test:

```ts
const cfg = {
  command: "node",
  args: [vaultnotesCli, "--version=v1-insecure"],
  env: {},
  timeoutMs: 10000,
  approvedByUser: true,
  isControlledFixture: true,
};
const session = new McpStdioSession(cfg);
await session.connect();
try {
  const tools = await session.listTools();
  // ... runDefensiveValidation(...)
} finally {
  await session.disconnect();
}
```

#### 3c. Negative tests to run yourself (verified error messages)

```bash
node --input-type=module -e '
import { validateStdioConfig } from "./packages/mcp-core/dist/index.js";
const cases = [
  ["missing approval", { command: "node", approvedByUser: false }],
  ["not allowlisted",  { command: "rm", approvedByUser: true }],
  ["shell metachar",   { command: "node;whoami", approvedByUser: true }],
  ["bad timeout",      { command: "node", approvedByUser: true, timeoutMs: 50 }],
];
for (const [label, cfg] of cases) {
  try { validateStdioConfig(cfg); console.log(label, "-> UNEXPECTED OK"); }
  catch (e) { console.log(label, "->", e.name + ":", e.message); }
}'
```

Expected:

```text
missing approval -> McpSecurityError: Explicit user approval is required before launching a local MCP executable.
not allowlisted  -> McpSecurityError: Executable "rm" is not in the allowlist (node, npx, tsx, python3, uvx).
shell metachar   -> McpSecurityError: Executable "node;whoami" contains disallowed shell metacharacters.
bad timeout      -> McpSecurityError: Invalid STDIO config: Number must be greater than or equal to 1000
```

### 4. Layer 3 — Standalone client script (using `McpStdioSession`)

Use the **built** `dist` (plain `node`), so it works without `tsx`:

```bash
cat > /tmp/mcp-connect-smoke.mjs <<'EOF'
import path from "node:path";
import { McpStdioSession } from "/home/abdulazeez/github/hardline/packages/mcp-core/dist/index.js";

const cli = path.resolve(process.cwd(), "demo/vaultnotes-mcp/dist/cli.js");

const session = new McpStdioSession({
  command: "node",
  args: [cli, "--version=v1-insecure"],
  env: {},
  timeoutMs: 10000,
  approvedByUser: true,
  isControlledFixture: true,
});

await session.connect();
try {
  const tools = await session.listTools();
  console.log("tools:", tools.map((t) => `${t.name} — ${t.description.slice(0, 60)}`));
  const res = await session.callTool("list_notes", {});
  console.log("list_notes:", res.isError, res.durationMs + "ms", JSON.stringify(res.parsedPayload));
} finally {
  await session.disconnect();
}
EOF
node /tmp/mcp-connect-smoke.mjs
```

To test your own server, change `command`/`args` (e.g. `npx`, `python3`, `uvx`) and keep
`approvedByUser: true`.

### 5. Layer 4 — HTTP API (curl)

Start the app: `pnpm dev` → <http://localhost:3001>.

**Step 1 — register the server** (`POST /api/servers`, runs `validateStdioConfig`):

```bash
PROJECT_ID=$(curl -s http://localhost:3001/api/projects | python3 -c 'import sys,json; print(json.load(sys.stdin)["projects"][0]["id"])')

curl -s -X POST http://localhost:3001/api/servers \
  -H 'Content-Type: application/json' \
  -d "{
    \"projectId\": \"$PROJECT_ID\",
    \"name\": \"VaultNotes v1\",
    \"description\": \"Synthetic notes fixture\",
    \"transportType\": \"STDIO\",
    \"versionName\": \"v1.0.0\",
    \"connectionConfig\": {
      \"command\": \"node\",
      \"args\": [\"$PWD/demo/vaultnotes-mcp/dist/cli.js\", \"--version=v1-insecure\"],
      \"timeoutMs\": 10000,
      \"approvedByUser\": true,
      \"isControlledFixture\": true,
      \"env\": {}
    }
  }"
```

Response gives `server.id` and `server.versions[0].id`.

**Step 2 — connect + discover tools** (`POST /api/servers/:id/connect`):

```bash
curl -s -X POST "http://localhost:3001/api/servers/$SERVER_ID/connect" \
  -H 'Content-Type: application/json' \
  -d "{\"versionId\": \"$VERSION_ID\"}"
```

Response shape:

```json
{ "connected": true, "versionId": "...", "versionName": "v1.0.0", "tools": [ ... ] }
```

**Step 3 — read persisted tools** (`GET /api/servers/:id/tools`):

```bash
curl -s "http://localhost:3001/api/servers/$SERVER_ID/tools?versionId=$VERSION_ID"
```

**Step 4 — disconnect** (`POST /api/servers/:id/disconnect`) sets status back to `DISCONNECTED`.

Notes:

- `connect` merges configs in order: stored `connectionConfig` ← `version.connectionOverride` ←
  request-body `connectionConfig`. Pass per-connection secrets in the connect body, **not** at
  registration time (the API redacts sensitive-looking keys before storing).
- Errors: `McpSecurityError` → HTTP 400 `{ error, details: { code: "McpSecurityError" } }`; other
  failures → HTTP 500 with a redacted message. On failure the server status is set to `ERROR`.

### 6. Layer 5 — UI

`pnpm dev` → <http://localhost:3001/servers> → **Connect MCP Server** (also on `/overview`,
`/analysis`, `/campaigns`).

Dialog fields (`apps/web/components/servers/connect-server-dialog.tsx`):

- Server name, Workspace (auto-creates one if none exists)
- Executable command (`node`, `npx`, `tsx`, `python3`, `uvx`)
- Working directory, Timeout (ms)
- Arguments — one per line
- Environment variables — `KEY=VALUE` per line, sent only for the connection, never stored
- Must tick **"I approve launching this local executable…"** or the button stays disabled

On submit it does `POST /api/servers` then `POST /api/servers/:id/connect`, and shows the
discovered tool count.

### 7. Layer 6 — External sanity check with MCP Inspector

```bash
npx @modelcontextprotocol/inspector node demo/vaultnotes-mcp/dist/cli.js --version=v2-hardened
```

Then in the Inspector UI: **Connect** → **Tools** → list tools → invoke `list_notes` / `read_note`.

### 8. Testing a third-party server — checklist

1. **Raw protocol** (Layer 1) — does `initialize` + `tools/list` respond?
2. **Config validation** — command is allowlisted, no shell metacharacters, timeout in range,
   `approvedByUser: true`.
3. **Env hygiene** — check you don't need a blocked env var (`DATABASE_URL`, `FIREWORKS_*`,
   `OPENAI_*`, `ANTHROPIC_*`, `AWS_*`); they will be stripped.
4. **Connection via API/UI** — confirm tools are discovered and `status` becomes `CONNECTED`.
5. **Static scan** — inspect `staticRiskFlags` on the returned tools (unbounded strings, path/URL
   fields, permissive `additionalProperties`, instruction-override text).
6. **Invocation** — only invoke tools against controlled fixtures or read-only tools you
   understand; `callTool` has the same `timeoutMs` limit.

---

## Part F — Copy-paste live examples

### Example A — End-to-end curl script (register → connect → list tools → run campaign → export)

Requires: `pnpm dev` running on port 3001, Postgres seeded.

```bash
set -euo pipefail
BASE=http://localhost:3001
REPO_ROOT=$(pwd)
CLI="$REPO_ROOT/demo/vaultnotes-mcp/dist/cli.js"

# 1. Get (or create) a workspace
PROJECT_ID=$(curl -s "$BASE/api/projects" | python3 -c '
import sys, json
d = json.load(sys.stdin)["projects"]
print(d[0]["id"] if d else "")
')
if [ -z "$PROJECT_ID" ]; then
  PROJECT_ID=$(curl -s -X POST "$BASE/api/projects" \
    -H 'Content-Type: application/json' \
    -d '{"name":"My MCP Workspace","description":"Created from guide"}' \
    | python3 -c 'import sys,json; print(json.load(sys.stdin)["project"]["id"])')
fi
echo "PROJECT_ID=$PROJECT_ID"

# 2. Register the server
REGISTERED=$(curl -s -X POST "$BASE/api/servers" \
  -H 'Content-Type: application/json' \
  -d "{
    \"projectId\": \"$PROJECT_ID\",
    \"name\": \"VaultNotes Guide Test $(date +%s)\",
    \"description\": \"Created from the MCP connection guide\",
    \"transportType\": \"STDIO\",
    \"versionName\": \"v1.0.0\",
    \"connectionConfig\": {
      \"command\": \"node\",
      \"args\": [\"$CLI\", \"--version=v1-insecure\"],
      \"env\": {},
      \"timeoutMs\": 10000,
      \"approvedByUser\": true,
      \"isControlledFixture\": true
    }
  }")
SERVER_ID=$(echo "$REGISTERED" | python3 -c 'import sys,json; print(json.load(sys.stdin)["server"]["id"])')
VERSION_ID=$(echo "$REGISTERED" | python3 -c 'import sys,json; print(json.load(sys.stdin)["server"]["versions"][0]["id"])')
echo "SERVER_ID=$SERVER_ID VERSION_ID=$VERSION_ID"

# 3. Connect + discover tools
curl -s -X POST "$BASE/api/servers/$SERVER_ID/connect" \
  -H 'Content-Type: application/json' \
  -d "{\"versionId\":\"$VERSION_ID\"}" \
  | python3 -c '
import sys, json
r = json.load(sys.stdin)
print("connected:", r.get("connected"))
print("tools:", [t["toolName"] for t in r.get("tools", [])])
for t in r.get("tools", []):
    print(" -", t["toolName"], "flags:", len(t.get("staticRiskFlags", [])))
'

# 4. Create + run a validation campaign
CAMPAIGN_ID=$(curl -s -X POST "$BASE/api/campaigns" \
  -H 'Content-Type: application/json' \
  -d "{\"projectId\":\"$PROJECT_ID\",\"serverVersionId\":\"$VERSION_ID\"}" \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["campaign"]["id"])')

curl -s -X POST "$BASE/api/campaigns/$CAMPAIGN_ID/start" \
  | python3 -c '
import sys, json
c = json.load(sys.stdin)["campaign"]
print("campaign:", c["status"], c["passedChecks"], "passed /", c["failedChecks"], "failed /", c["totalChecks"], "total")
print("findings:", len(c.get("findings", [])))
'

# 5. Export the campaign report
curl -s "$BASE/api/exports/$CAMPAIGN_ID?format=markdown" | head -40
```

### Example B — Minimal `hello-mcp` server (full setup)

```bash
mkdir -p /tmp/hello-mcp && cd /tmp/hello-mcp
npm init -y
npm install @modelcontextprotocol/sdk zod
cat > index.mjs <<'EOF'
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "hello-mcp", version: "1.0.0" });

server.tool(
  "hello",
  "Say hello to a name.",
  { name: z.string().min(1).max(50) },
  async ({ name }) => ({
    content: [{ type: "text", text: `Hello, ${name}!` }],
  })
);

await server.connect(new StdioServerTransport());
EOF
echo "Created /tmp/hello-mcp/index.mjs — register it in Hardline with command=node, args=index.mjs, cwd=/tmp/hello-mcp"
```

### Example C — Seeded fixture IDs (for direct curl use after `pnpm db:seed`)

```bash
curl -s http://localhost:3001/api/servers | python3 -c '
import sys, json
for s in json.load(sys.stdin)["servers"]:
    print(s["name"], "->", s["id"])
    for v in s["versions"]:
        print("   ", v["versionName"], "->", v["id"])
'
```

Then connect a specific version:

```bash
curl -s -X POST "http://localhost:3001/api/servers/<SERVER_ID>/connect" \
  -H 'Content-Type: application/json' \
  -d '{"versionId":"<VERSION_ID>"}'
```

### Example D — One-click demo via curl

```bash
curl -s -X POST http://localhost:3001/api/demo/run-audit \
  | python3 -m json.tool
```

Response:

```json
{
  "baselineCampaignId": "...",
  "candidateCampaignId": "...",
  "comparisonId": "...",
  "resolvedFindingsCount": 4
}
```

### Example E — Negative tests (what must be rejected)

```bash
# 1. No approval — expect HTTP 400 with McpSecurityError
curl -s -X POST http://localhost:3001/api/servers \
  -H 'Content-Type: application/json' \
  -d '{
    "projectId":"<PROJECT_ID>",
    "name":"Should Fail",
    "transportType":"STDIO",
    "connectionConfig":{"command":"node","approvedByUser":false}
  }' | python3 -m json.tool

# 2. Non-allowlisted executable — expect HTTP 400
curl -s -X POST http://localhost:3001/api/servers \
  -H 'Content-Type: application/json' \
  -d '{
    "projectId":"<PROJECT_ID>",
    "name":"Should Fail 2",
    "transportType":"STDIO",
    "connectionConfig":{"command":"rm","approvedByUser":true}
  }' | python3 -m json.tool

# 3. Shell metacharacters — expect HTTP 400
curl -s -X POST http://localhost:3001/api/servers \
  -H 'Content-Type: application/json' \
  -d '{
    "projectId":"<PROJECT_ID>",
    "name":"Should Fail 3",
    "transportType":"STDIO",
    "connectionConfig":{"command":"node;whoami","approvedByUser":true}
  }' | python3 -m json.tool
```

---

## Part G — Troubleshooting & environment notes

| Symptom | Likely cause | What to do |
|---|---|---|
| `MCP error -32000: Connection closed` | The spawned server exited before replying to `initialize` | Run the Layer 1 raw smoke test; check the command/args/cwd; ensure the server writes nothing to stdout except MCP JSON-RPC |
| `MCP connect timed out after 10000ms` | Server slow to start (e.g. `npx` cold download) or not an MCP server | Warm the cache, raise timeout (max 60000), verify with MCP Inspector |
| `Executable "..." is not in the allowlist` | Command not allowlisted | Use `node`, `npx`, `tsx`, `python3`, `uvx` or edit `MCP_ALLOWED_EXECUTABLES` |
| `Explicit user approval is required…` | `approvedByUser` missing/false | Tick the approval checkbox or set `approvedByUser: true` |
| `Local STDIO execution is disabled` | `MCP_ALLOW_LOCAL_STDIO=false` | Set it to `true` in `.env` / `apps/web/.env.local` |
| API returns 500 `Can't reach database server` | Postgres not running | `docker compose up -d` then `pnpm db:migrate && pnpm db:seed` |
| `Demo workspace not seeded` | `pnpm db:seed` not run | Run `pnpm db:seed` |
| Tool count 0 after connect | Server responded to `tools/list` with an empty list | Check the server actually registers tools |

### Verified environment quirks in this workspace

1. **Postgres is not running by default here.** `pg_isready` reports no response and the Docker
   socket is not accessible from this sandbox. API/UI calls and the DB-backed test will fail until
   Postgres is started in an environment with Docker access.

2. **Nested Node→Node STDIO spawn gets an immediate stdin EOF in this WSL2 sandbox.**
   When a Node process (vitest, the SDK transport) spawns a `node` child, the child's
   `process.stdin` fires `end` at ~30 ms even though the pipe is open. Result:
   `McpError: MCP error -32000: Connection closed`.

   What was verified:

   - The raw shell pipe (Layer 1) works — the demo server responds correctly.
   - `cat`/`python3` children get stdin fine; only `node` children spawned *from node* see EOF.
   - Same behavior on Node 18, 20, 22, 24 → it's the environment (WSL2 kernel
     `6.18.58.1-microsoft-standard-WSL2` + sandbox), not the Hardline code.
   - Workaround: run the live integration test outside this sandbox, or use Layer 1 / Layer 3
     from a shell where Node→Node spawn works.

3. **`pnpm exec tsx` fails here** with `listen EPERM /tmp/tsx-1000/…pipe` (tsx's IPC socket is
   blocked by the sandbox). Use plain `node` against built `dist/` files, or `vitest`, instead.

---

## Part H — Optional frontend improvements (ideas only, not implemented)

The frontend was left unchanged. If you want to make it more beginner-friendly later, these are
low-risk ideas:

1. **Quick-fill buttons in the Connect dialog** — "Use VaultNotes v1 fixture" / "Use EdgeFetch v1
   fixture" that prefill command + args (requires a small server-side endpoint to supply the repo
   path, since the browser can't know it).
2. **"Test connection" button** — run `connect` without persisting, show raw stderr on failure.
   Today, connection failures only surface a one-line error.
3. **Copyable command snippet** on the Servers page — show the exact `node …/cli.js --version=…`
   for each seeded version so users can run the Layer 1 smoke test.
4. **Guided empty state** — on a fresh install with no seed, offer "Seed demo workspace" or a
   link to the setup steps.
5. **Show connection config** (redacted) on each server card so users can see what will be spawned.
6. **Surface the MCP Inspector command** next to the Connect dialog for debugging.

None of these are required for the platform to work — the seeded fixtures already give a complete
beginner path.

---

## Appendix — File map & glossary

| Concern | File |
|---|---|
| STDIO client / connect / listTools / callTool | `packages/mcp-core/src/client.ts` |
| Allowlist, approval, env stripping | `packages/mcp-core/src/security.ts` |
| Config schema | `packages/shared/src/schemas.ts` |
| Secret redaction | `packages/shared/src/redaction.ts` |
| Connect + scan orchestration | `apps/web/services/validation-orchestrator.ts` |
| API routes | `apps/web/app/api/servers/...` |
| Connect dialog | `apps/web/components/servers/connect-server-dialog.tsx` |
| Servers page | `apps/web/app/(dashboard)/servers/page.tsx` |
| Live connection tests | `tests/integration/defensive-audit-e2e.test.ts` |
| Demo MCP servers | `demo/vaultnotes-mcp`, `demo/edgefetch-mcp` |
| Seed data | `packages/database/prisma/seed.ts` |

### Glossary

- **MCP** — Model Context Protocol; a standard for exposing tools to AI clients.
- **STDIO transport** — the client launches the server as a child process and exchanges
  newline-delimited JSON-RPC over stdin/stdout.
- **`initialize`** — first MCP handshake; negotiates protocol version and capabilities.
- **`tools/list`** — returns tool names, descriptions, and input schemas.
- **`tools/call`** — invokes a tool with arguments.
- **Controlled fixture** — a synthetic, in-memory MCP server bundled with Hardline
  (`isControlledFixture: true`) used for safe active validation.
- **Static risk flag** — a deterministic finding produced by the metadata scanner or schema
  analyzer when a server is connected.
