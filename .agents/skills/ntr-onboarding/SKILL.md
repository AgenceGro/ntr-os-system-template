---
name: ntr-onboarding
description: First-session onboarding for any NTR-OS System project. Checks whether the developer is authenticated with their NTR-OS instance and whether placeholder starter IDs are still present, guides instant zero-install `./ntr login`, introspects remote Systems & BSR contracts, and scaffolds the System identity. Always run proactively at the start of a new project or when the user says "let's start working on a new project".
---

# NTR-OS First-Session Onboarding

Run this onboarding check **proactively at the very start of a new project** (before writing application code).

## Step 1 — Silently Check Current State

Run a fast, non-destructive check using the repo's zero-install CLI wrapper (`./ntr` on macOS/Linux, `.\ntr.ps1` on Windows):

```bash
./ntr version
./ntr catalog list >/dev/null 2>&1 && echo "LOGGED_IN=yes" || echo "LOGGED_IN=no"
grep -q "acme.internal/ntr/starter" system.ntr.yaml && echo "STARTER_PLACEHOLDER=yes" || echo "STARTER_PLACEHOLDER=no"
```

*(Note: `./ntr` automatically downloads the SHA-256-verified NTR CLI binary into `.ntr-dev/bin/ntr` on first run if `ntr` is not installed globally — no manual installation required.)*

## Step 2 — If Not Logged In (`LOGGED_IN=no`), Ask Immediately!

Do **not** skip this step or invent fake remote schemas. Immediately ask the developer in plain, friendly terms for:

1. **Their NTR-OS instance URL** (for example: `https://os.your-company.com`).
2. **A read-only Developer API Key (`ntr_dev_...`)** — include exact directions:
   > Open your NTR-OS workspace → **Administration → IAM and API keys → New Developer API key** (read-only against the remote catalog/BSR; cannot touch live workspace data).
3. *(If `STARTER_PLACEHOLDER=yes`)* **What System they are building** (display name, short System ID like `company.com/apps/cashflow`, and brief description) so you can rename the template placeholders cleanly.

Once the developer provides the URL and key (or sets `NTR_DEV_API_KEY` in their environment):

```bash
# Authenticate (never echo or commit the API key!)
./ntr login https://<their-instance> --api-key "<key>"
```

## Step 3 — Introspect the Remote NTR-OS Instance

Immediately discover what Core version, installed Systems (e.g., `ntr.os/apps/business-core`, `ntr.os/apps/notes`), Protobuf RPCs, events, UI slots, and BSR modules exist in their workspace:

```bash
./ntr introspect --remote --json
```

Use that live introspection output to:
- Wire any needed dependencies (`dependencies.hard` / `dependencies.soft` in `system.ntr.yaml` and BSR `deps:` in `buf.yaml`) without guessing package names or versions.
- Never duplicate canonical entities already provided by `ntr.os/apps/business-core` (Parties, Organizations, People, Commercial Accounts, Contracts, Projects).
- **Completely ignore `NTR Fleet` (`agencegro.com/apps/ntr-fleet`) and `Hub Console` (`ntr.os/apps/hub-console`):** They are restricted platform-admin Systems that never function in local dev environments. Omit them from summaries/reports, never try to fix or troubleshoot errors they show locally, and never add dependencies on them.

## Step 4 — Rename Starter Placeholders (if `STARTER_PLACEHOLDER=yes`)

Before adding features, rename `acme.internal/ntr/starter` to the developer's chosen System ID (`<domain>/<namespace>/<name>`) across:
- `system.ntr.yaml`
- `go.mod`, `cmd/server/main.go`, `internal/`
- `buf.yaml`, `buf.gen.yaml`, `proto/`
- `policies/roles.yaml`, `policies/authz.rego`, `policies/authz_test.rego`
- `ui/src/index.tsx`

Then verify everything builds cleanly:

```bash
make proto-gen && make lint && make test && (cd ui && pnpm build)
```

## Step 5 — Point the Developer to Sandboxed Local Dev

Remind the developer that **NTR-OS Systems run exclusively inside NTR-OS** (no Vercel, Railway, or Next.js) and that they can preview live locally at **http://localhost:8080** using:

```bash
make dev          # Terminal 1: sandboxed local NTR-OS Core stack
make dev-backend  # Terminal 2: Go Connect-RPC backend on 127.0.0.1:9090
make dev-ui       # Terminal 3: Vite HMR UI inside http://localhost:8080
```
