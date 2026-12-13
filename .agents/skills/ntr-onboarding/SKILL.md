---
name: ntr-onboarding
description: First-session onboarding for any NTR-OS System project. Checks whether the developer is authenticated with their NTR-OS instance and whether placeholder starter IDs are still present, guides instant zero-install `./ntr login`, introspects remote Systems & BSR contracts, and scaffolds the System identity. Always run proactively at the start of a new project or when the user says "let's start working on a new project".
---

# NTR-OS First-Session Onboarding

> **System scope** — Work only in this System and the environment authorized by the user. Preserve caller identity. Use documented peer APIs. Leave Core, other Systems, shared infrastructure and production data untouched. Never request credentials in chat.
>
> [Core APIs](https://os.ntr.dev/docs/api/index.json) · [Go SDK](https://os.ntr.dev/docs/sdk/go/index.json) · [TypeScript SDK](https://os.ntr.dev/docs/sdk/typescript/index.json) · [Full Markdown](https://os.ntr.dev/llms-full.txt)
>
> Match the target Core publication, including its timestamp. Follow the indexed URL with `.md` or `.json`. Call only listed System operations with the required grants. Implement provider callbacks only when assigned. Stop and report missing capabilities, even if a generated client exposes more methods.
>
> [Public handbook](https://os.ntr.dev/docs) · [Rules for agents](https://os.ntr.dev/docs/scope.md) · [Markdown index](https://os.ntr.dev/llms.txt) · [Core changelog](https://os.ntr.dev/docs/changelog)

Run this onboarding check **proactively at the very start of a new project** (before writing application code).

## Step 1 — Silently Check Current State

Run a fast, non-destructive check using the repo's zero-install CLI wrapper (`./ntr` on macOS/Linux, `.\ntr.ps1` on Windows):

```bash
./ntr version
./ntr catalog list >/dev/null 2>&1 && echo "LOGGED_IN=yes" || echo "LOGGED_IN=no"
grep -q "acme.internal/ntr/starter" system.ntr.yaml && echo "STARTER_PLACEHOLDER=yes" || echo "STARTER_PLACEHOLDER=no"
```

*(Note: `./ntr` automatically downloads the SHA-256-verified NTR CLI binary into `.ntr-dev/bin/ntr` on first run if `ntr` is not installed globally — no manual installation required.)*

## Step 2 — Sign in only when authorized discovery is needed

Confirm the instance URL and System ID. Ask the developer to complete browser sign-in locally with `./ntr login https://<their-instance>`. Never ask for an API key in chat. Use an existing approved secret store for unattended workflows. Continue independent local work when access is unavailable.

If the starter placeholder remains, confirm the intended display name, System ID and purpose before renaming files.

## Step 3 — Introspect the Remote NTR-OS Instance

When authorized, discover what Core version, installed Systems (e.g., `ntr.os/apps/business-core`, `ntr.os/apps/notes`), Protobuf RPCs, events, UI slots, and BSR modules exist in their workspace:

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
(cd ui && pnpm install --frozen-lockfile) && make proto-gen && make lint && make test
```

## Step 5 — Point the Developer to Sandboxed Local Dev

Remind the developer that **NTR-OS Systems run exclusively inside NTR-OS** (no Vercel, Railway, or Next.js) and that they can preview live locally at **http://localhost:8080** using:

```bash
make dev          # Terminal 1: sandboxed local NTR-OS Core stack
make dev-backend  # Terminal 2: Go Connect-RPC backend on 127.0.0.1:9090
make dev-ui       # Terminal 3: Vite HMR UI inside http://localhost:8080
```
