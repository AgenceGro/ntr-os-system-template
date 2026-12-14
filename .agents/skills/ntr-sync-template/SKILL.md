---
name: ntr-sync-template
description: Pulls all latest NTR-OS platform updates into this project via `./ntr upgrade` (upgrades the local ntr CLI binary, syncs upstream improvements from AgenceGro/ntr-os-system-template with safe 3-tier ownership, refreshes local NTR-OS Core & mirrored peer container images, updates BSR `.proto` deps, and records the latest Core publication baseline). Run whenever the user asks to "pull the latest changes from NTR-OS", "update NTR-OS", "sync from template", or says yes to an `[NTR-OS Update Available]` prompt.
---

# Sync & Upgrade Project to Latest NTR-OS

Because GitHub's **"Use this template"** creates an independent Git history with no shared ancestor, never run a raw `git merge` against the template repo. Use `./ntr upgrade` and the safe 3-tier workflow below instead.

## File Ownership Tiers (Defined in `.ntr-template.json`)

| Tier | Paths | Sync Strategy |
| --- | --- | --- |
| **Tier 1 — Platform-Owned** | `docs/*`, `.agents/skills/*`, `.cursor/rules/*`, `ui/src/ntr-env.d.ts`, `pkg/ntrclient/*`, `third_party/ntr-core/*`, `ntr`, `ntr.ps1`, `ntr.cmd`, `scripts/sync-template.sh` | **Safe direct overwrite** from upstream `main`. |
| **Tier 2 — Hybrid** | `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `Makefile`, `Dockerfile`, `.github/workflows/*`, `buf.yaml`, `buf.gen.yaml`, `ui/vite.config.ts`, `.gitignore`, `.dockerignore` | **Intelligent 3-way merge** by the AI agent: incorporate upstream NTR-OS improvements while preserving project-specific System IDs, extra BSR deps, custom Make targets, hooks, and custom agent notes. |
| **Tier 3 — App-Owned** | `system.ntr.yaml`, `proto/*` (except `third_party/ntr-core`), `internal/*`, `cmd/*`, `migrations/*`, `policies/*`, `ui/src/index.tsx`, `README.md` | **NEVER overwrite automatically.** Inspect upstream diffs and report notable new patterns as optional recommendations to the user. |

## Upgrade Procedure

### 1. Run Unified `./ntr upgrade`
Check what's new (optional dry run: `./ntr upgrade --dry-run`), then run:

```bash
./ntr upgrade
```

This single command automatically:
1. Upgrades the local `ntr` CLI binary (SHA-256 verified) if a newer release is available.
2. Runs `./scripts/sync-template.sh` to copy updated **Tier 1** platform-owned files and stage any **Tier 2** diffs in `.ntr-dev/template-sync/tier2.diff` (and upstream copies in `.ntr-dev/template-sync/upstream/`).
3. Refreshes local NTR-OS Core & mirrored peer System container images (`ntr dev refresh-core`) without wiping local DB data.
4. Runs `buf dep update` if `buf.yaml` declares remote BSR dependencies.
5. Records `last_synced_publication_id`, `last_synced_commit`, and `last_synced_at` in `.ntr-template.json` and refreshes `.ntr-dev/update-status.json`.

*(If a repo does not yet have the latest `ntr` CLI with `upgrade`, run `./ntr --upgrade-wrapper` first or fall back to `./scripts/sync-template.sh && ./ntr dev refresh-core && ./scripts/sync-template.sh --mark-synced`.)*

### 2. Intelligently Merge Any Staged Tier 2 Hybrid Files
If `./ntr upgrade` prints `[Agent Action Required]`, inspect `.ntr-dev/template-sync/tier2.diff` and `.ntr-dev/template-sync/upstream/<file>`:
- Bring in new NTR-OS platform rules, Claude hooks, CI improvements, Dockerfile hardening, and Make targets.
- **Preserve** the project's custom System ID, Go module path, extra `buf.yaml` dependencies, custom hooks, and project-specific instructions in `AGENTS.md` / `CLAUDE.md`.

### 3. Regenerate Protos (If Needed) & Verify
If `.proto` dependencies changed, run `make proto-gen`. Then run the full verification loop:

```bash
./ntr lint .
opa test -v policies/
(cd ui && pnpm install --frozen-lockfile && pnpm build)
go test ./...
```

### 4. Summarize in Plain Language
Report concisely to the developer (avoiding unnecessary jargon for non-technical builders):
- Which new NTR-OS Core release(s) were pulled (and link to the release notes)
- Whether local dev containers, CLI, and platform docs/skills were refreshed
- Any Tier 2 files merged while keeping their project customizations intact
- Any optional new NTR-OS features (e.g. widgets, split views, agent presence) they could adopt next

> **Snoozing:** If the developer declines an update prompt (*"not now"*), run `./ntr updates --dismiss` so update prompts stay quiet until the next NTR-OS Core publication.
