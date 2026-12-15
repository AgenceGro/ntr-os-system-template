# NTR-OS System Template

> **System scope** — Work only in this System and the environment authorized by the user. Preserve caller identity. Use documented peer APIs. Leave Core, other Systems, shared infrastructure and production data untouched. Never request credentials in chat.
>
> [Core APIs](https://os.ntr.dev/docs/api/index.json) · [Go SDK](https://os.ntr.dev/docs/sdk/go/index.json) · [TypeScript SDK](https://os.ntr.dev/docs/sdk/typescript/index.json) · [Full Markdown](https://os.ntr.dev/llms-full.txt)
>
> Match the target Core publication, including its timestamp. Follow the indexed URL with `.md` or `.json`. Call only listed System operations with the required grants. Implement provider callbacks only when assigned. Stop and report missing capabilities, even if a generated client exposes more methods.
>
> [Public handbook](https://os.ntr.dev/docs) · [Rules for agents](https://os.ntr.dev/docs/scope.md) · [Markdown index](https://os.ntr.dev/llms.txt) · [Core changelog](https://os.ntr.dev/docs/changelog)

Official starter repository for building a **System** that runs natively inside **NTR-OS**.

> **Read this first — What is NTR-OS?**
>
> **NTR-OS** is an enterprise application operating system. Instead of building, hosting, authenticating, and wiring dozens of disconnected web apps, your business capabilities are built as self-contained **Systems** (CRM, Notes, Cashflow, Chat, Marketing, Docs, AI Brain, etc.) that plug dynamically into one unified NTR-OS workspace.
>
> NTR-OS Core provides the entire operating platform out of the box: unified Web Shell (dock, sidebar, topbar, breadcrumbs, `Cmd+K`, notifications, theming), IAM & SSO & External Guests, Zero-Trust OPA/PDP authorization, isolated PostgreSQL databases, Transactional Outbox & NATS JetStream events, Valkey cache, Object Storage, AI & Model Routing, OAuth2 External Connectors, Email, Public Sharing, Audit Logs, and Kubernetes lifecycle management.

---

## Hosted Inside NTR-OS — NOT Externally

> **CRITICAL ARCHITECTURE RULE:**
>
> **An NTR-OS System is hosted exclusively inside an NTR-OS instance — NEVER on an external hosting platform.**
>
> - **NO Vercel, Netlify, Railway, Render, Fly.io, Heroku, or Cloudflare Pages.**
> - **NO Next.js, Remix, Nuxt, Astro SSR, Express, or Node.js runtime servers.**
> - **NO external auth/BaaS platforms** (no Auth0, Clerk, Firebase Auth, Supabase Auth/DB).
>
> Every System compiles into **one hardened, non-root distroless container** containing:
> 1. Your **Go Connect-RPC backend** listening strictly on `127.0.0.1:9090` behind the Core-injected `ntr-pdp` authorization sidecar.
> 2. Your **React + TypeScript frontend** compiled into a **pure static ESM bundle** (`ui/dist/entry.js`) embedded inside the Go binary (`//go:embed ui/dist`) and dynamically mounted by the NTR-OS Core Web Shell.
>
> When you run [`make release`](docs/DEVELOPER_WORKFLOW.md#releasing-and-publishing-a-new-version), your container image + manifest + Protobuf contracts are published to your NTR-OS registry, where an Instance Admin installs and runs it inside Kubernetes via `ntr-operator`.

---

## Recommended Stack

We strongly encourage building every NTR-OS System with the provided, battle-tested stack:

| Layer | Recommended Technology | Notes |
| --- | --- | --- |
| **Backend** | **Go** + **Connect-RPC (Protobuf)** + **PostgreSQL** | Binary Protobuf only on the wire; isolated `sys_<hash>` database + `_ntr.outbox` provisioned automatically by NTR-OS; includes `pkg/ntrclient` for peer System RPCs with automatic identity forwarding. |
| **Authorization** | **OPA Rego v1** (`policies/authz.rego` + `policies/roles.yaml`) | Evaluated automatically by the unmodifiable `ntr-pdp` sidecar on every RPC. |
| **Frontend** | **React 19 + TypeScript** (static Vite ESM bundle) | Mounted inside the NTR-OS Shell; uses shared `react`, `react-dom`, `@ntr-os/sdk`, and `@ntr-os/ui` from the Shell import map. |
| **Visuals / UI** | **Arc UI** (`@ntr-os/ui` Shell bridge + Arc UI library) | 60+ Arc components (including `NtrDataGrid`, lazy `NtrRichTextEditor`, `NtrResourcePicker`, `NtrPrincipalChip`, `NtrCombobox`, `NtrDatePicker`, `NtrResizablePanels`, `NtrReorderableList`) are pre-exposed via `@ntr-os/ui` at zero bundle cost. **Need Arc Pro?** Purchase Arc Pro here: **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**. |
| **CLI Wrapper** | **Zero-install `./ntr` / `.\ntr.ps1`** | Bundled directly in this repo — automatically downloads the SHA-256-verified NTR CLI binary for macOS, Linux, or Windows on first run. |
| **AI Agent Skills** | **Bundled NTR-OS skills** in [`.agents/skills/`](.agents/skills/) | First-party onboarding, NTR-OS + Arc UI, and smart template-sync skills auto-discovered by AI agents. |

### Arc UI & Arc Pro

This template uses **Arc UI** as the visual foundation and bundles first-party NTR-OS skills directly in `.agents/skills/`:
- `.agents/skills/ntr-onboarding/` — prompts developers to log into their NTR-OS instance immediately and introspect installed Systems.
- `.agents/skills/ntr-ui/` (**NTR-UI**) — spatial grid, control height parity, component-reuse, transparent `/arc-pro` delegation, runtime theming, and reduced-motion visual verification standards.
- `.agents/skills/ntr-sync-template/` — safe 3-tier sync & smart merge from upstream `AgenceGro/ntr-os-system-template`.

Arc UI offers free components (free skill at `https://uiarc.dev/r/skills/arc/SKILL.md` and MCP at `https://uiarc.dev/api/mcp`) alongside paid **Arc Pro** components and workflows. Many core and Pro-grade components are already bridged into every System through `@ntr-os/ui`, and developers who want full Arc Pro access can purchase it at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**.

---

## Golden Rules for Developers & AI Agents

1. **Use NTR-OS SDKs instead of re-inventing platform features** — see [`docs/SDKS_AND_CORE_SERVICES.md`](docs/SDKS_AND_CORE_SERVICES.md).
2. **Never invent users, logins, passwords, or sessions — and never show raw `principal:...` IDs** — NTR-OS IAM owns all internal members, external guests, SSO, MFA, API keys, and sessions. Read the active user from `useNtrHost().principal` (UI) and PDP headers (Go), and render users with `useNtrPrincipals`, `<NtrPrincipalChip />`, and `<NtrAvatar />`.
3. **Use Managed Chrome v2 instead of duplicate sidebars/bars** — drive the Shell's Managed Main Menu (`useNtrSidebar`), topbar breadcrumbs/filters (`useNtrTopbar` with strict `NtrIconName` icons and `select` / `filter-menu` facets), docked right inspector (`useNtrInspectorRail`), shortcuts (`useNtrShortcuts`), floating bulk bar (`useNtrSelectionBar`), and `Cmd+K` (`useNtrCommands` + `quick_create` slots).
4. **Always inherit the runtime NTR-OS theme/skin** — use the runtime CSS variables (`--background`, `--surface`, `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--accent`, etc.) and zero-bundle-cost `@ntr-os/ui` components (including lazy `<NtrRichTextEditor />` and anti-flicker `<NtrSkeleton delayMs={150} />`) so Light/Dark mode and density match every other System in the workspace.
5. **Never duplicate Business Core entities** (`organizations`, `clients`, `companies`, `suppliers`, `people`, `contacts`, `contracts`, `projects`) — depend on `ntr.os/apps/business-core`, call peers with `pkg/ntrclient`, pick entities with `<NtrResourcePicker />` / `<NtrEntityPicker />`, and link them with `<NtrEntityLink />`.

---

## Quickstart

### 1. Create your repository from this template
Click **"Use this template"** on GitHub and replace `acme.internal/ntr/starter` with your unique System ID (`<domain>/<namespace>/<name>`) in:
- `system.ntr.yaml`
- `go.mod` and `internal/items/service.go`
- `buf.yaml`, `buf.gen.yaml`, and `proto/`
- `CLAUDE.md` / `AGENTS.md`

### 2. Log into your NTR-OS instance (Zero Manual CLI Install!)
This repository includes `./ntr` (macOS/Linux) and `.\ntr.ps1` / `ntr.cmd` (Windows) wrappers that automatically download the SHA-256-verified NTR CLI binary into `.ntr-dev/bin/` on first run:
```bash
# Authenticate locally using browser sign-in
./ntr login https://os.your-instance.com

# Discover Systems & contracts installed in your instance (read-only — never mutates prod!)
./ntr catalog list
./ntr introspect --remote
```
*(Prefer a global install? Run `curl -fsSL https://hub.os.ntr.dev/cli/install.sh | sh` on macOS/Linux, or `irm https://hub.os.ntr.dev/cli/install.ps1 | iex` on Windows PowerShell.)*

### 3. Boot your sandboxed local NTR-OS Core stack
Everything runs locally in Docker/OrbStack with zero risk of touching production data:
```bash
make dev          # pulls pre-built Core images, creates isolated sys_<hash> DB + _ntr.outbox, runs /migrations/*.sql, opens Shell on http://localhost:8080
make dev-backend  # loads .ntr-dev/system.env and runs your Go Connect-RPC server strictly on 127.0.0.1:9090 behind ntr-pdp
make dev-ui       # starts Vite HMR on :5174, reverse-proxied live inside http://localhost:8080
```
Open **http://localhost:8080** — your System appears automatically on the far-left **Systems Dock** with its custom SVG icon, declared storage buckets/settings/feature gates register with full parity via `NTR_DEV_SYSTEM_DIR`, `.proto` edits rebuild `descriptors.pb` automatically, and `policies/authz.rego`, `policies/roles.yaml`, or `system.ntr.yaml` hot-reload within ~2 seconds. Run `./ntr dev refresh-core` anytime to pull fresh local Core container images.

### 4. Generate Protobuf stubs, verify, and publish
```bash
make proto-gen        # regenerate Go + TypeScript Connect-RPC stubs after editing proto/
make lint             # ntr lint (validates manifest, SVG icon, rolling DDL safety)
make test             # Go tests + OPA Rego policy tests (opa test -v policies/)
make release-plan     # offline preview of images and platforms
make release          # test, build, push images and register the release
make push             # verify existing images and register, without building
```
Your release appears as **Registered** in **Administration → Systems manager**, where an Admin approves declared egress hosts and clicks **Install** (or test safely in production with `ntr preview`).

### 5. Keep your project up to date with future template improvements
Ask your AI coding agent **"sync this project from the NTR-OS template"**, or run:
```bash
./scripts/sync-template.sh --check   # preview upstream template improvements
make sync-template                   # auto-update docs/skills/typings + stage smart-merge diffs
```
See [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) — your System's own code (`system.ntr.yaml`, `internal/`, `proto/`, `ui/src/index.tsx`) is never overwritten.

---

## Documentation Index

| Document | What's Inside |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Concise AI coding agent playbook (automatically loaded by Antigravity, Codex, OpenCode, etc.). |
| [`CLAUDE.md`](CLAUDE.md) | Non-negotiable NTR-OS platform invariants and authoring checklist for Claude Code & AI builders. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How Systems run inside NTR-OS, container hardening, 2-phase PDP auth, PostgreSQL + Outbox, SemVer & BSR contract enforcement. |
| [`docs/SYSTEM_MANIFEST_REFERENCE.md`](docs/SYSTEM_MANIFEST_REFERENCE.md) | Authoritative field-by-field `system.ntr.yaml` reference covering all 13 UI slots, `i18n`, `ui_required_permission`, `extensions.activity_types`, `realtime` (`channel_token`, `allow_external`), `connectors`, `public_sharing`, `portal`, and every `ntr lint` rule. |
| [`docs/REGO_AND_SECURITY_REFERENCE.md`](docs/REGO_AND_SECURITY_REFERENCE.md) | Exact OPA Rego `input.jwt` / `input.rpc` / `input.resource` schema, `data.ntr_state`, Phase 1 vs Phase 2 `AuthorizeResource`, `policies/roles.yaml`, Headless / API-Only System Access, and External Guest isolation. |
| [`docs/BACKEND_RUNTIME_REFERENCE.md`](docs/BACKEND_RUNTIME_REFERENCE.md) | Exact `_ntr.outbox` & `_ntr.inbox_dedupe` DDL, injected pod env vars, binary Connect-RPC headers (`X-Ntr-Locale`, `pkg/ntrclient`), inbound webhooks & event delivery, and live BSR discovery (`buf ls-files`). |
| [`docs/SDKS_AND_CORE_SERVICES.md`](docs/SDKS_AND_CORE_SERVICES.md) | Complete reference for every NTR-OS Frontend (`@ntr-os/sdk`, `@ntr-os/ui`) and Backend Core Service SDK (i18n `useNtrT`, Auth/Guests, Business Core `PartyService`, Rich Activity Cards, Realtime Ed25519 Channel ACL, Hybrid Mailbox Sync, Storage, AI & Models, Connectors, Public Sharing, Search, Settings, Scheduler, Slots, MCP). |
| [`docs/UI_AND_ARC.md`](docs/UI_AND_ARC.md) | Arc UI + Arc Pro ([https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)), all 60+ pre-exposed `@ntr-os/ui` components, runtime theme CSS variables, Managed Chrome v2 rules, and animated SVG rail icons. |
| [`docs/DEVELOPER_WORKFLOW.md`](docs/DEVELOPER_WORKFLOW.md) | End-to-end developer loop: `ntr` CLI install, Developer API Keys, pulling remote catalogs, local sandboxed `ntr dev`, mock seeding, `ntr preview`, and `ntr push` SemVer rules. |
| [`.agents/skills/`](.agents/skills/) | Bundled NTR-OS onboarding, Arc UI, and template-sync skills directly inside the repository. |
