---
name: ntr-sync-template
description: Pulls all latest NTR-OS platform updates into this project: syncs upstream improvements from AgenceGro/ntr-os-system-template (docs, SDK typings, skills, build config), upgrades the local ntr CLI wrapper, refreshes local NTR-OS Core & mirrored peer System container images (`ntr dev refresh-core`), and updates BSR `.proto` dependencies. Run whenever the user asks to "pull the latest changes from NTR-OS", "update NTR-OS", "sync from template", "update from the NTR-OS template", or "pull latest template docs/SDKs".
---

# Sync Project from NTR-OS System Template

Because GitHub's **"Use this template"** creates an independent Git history with no shared ancestor, never run a raw `git merge` against the template repo. Follow this safe 3-tier sync workflow instead.

## File Ownership Tiers (Defined in `.ntr-template.json`)

| Tier | Paths | Sync Strategy |
| --- | --- | --- |
| **Tier 1 — Platform-Owned** | `docs/*`, `.agents/skills/*`, `.cursor/rules/*`, `ui/src/ntr-env.d.ts`, `third_party/ntr-core/*`, `ntr`, `ntr.ps1`, `ntr.cmd`, `scripts/sync-template.sh` | **Safe direct overwrite** from upstream `main`. |
| **Tier 2 — Hybrid** | `AGENTS.md`, `CLAUDE.md`, `Makefile`, `Dockerfile`, `.github/workflows/*`, `buf.yaml`, `buf.gen.yaml` | **Intelligent 3-way merge** by the AI agent: incorporate upstream NTR-OS improvements while preserving project-specific System IDs, extra BSR deps, custom Make targets, and custom agent notes. |
| **Tier 3 — App-Owned** | `system.ntr.yaml`, `proto/*` (except `third_party/ntr-core`), `internal/*`, `cmd/*`, `migrations/*`, `policies/*`, `ui/src/index.tsx`, `README.md` | **NEVER overwrite automatically.** Inspect upstream diffs and report notable new patterns as optional recommendations to the user. |

## Sync Procedure

### 1. Preview Upstream Changes
Run the built-in helper script in check mode first:

```bash
./scripts/sync-template.sh --check
```

This fetches `https://github.com/AgenceGro/ntr-os-system-template` (`main`) into a temporary directory, compares against `last_synced_commit` in `.ntr-template.json`, and prints:
- New upstream commits since the last sync
- Files changed in Tier 1, Tier 2, and Tier 3

### 2. Apply Tier 1 Updates & Generate Tier 2 Diffs
If the working tree is clean (or the user approves), run:

```bash
./scripts/sync-template.sh
```

This automatically:
1. Copies updated **Tier 1** platform-owned files into the repo.
2. Writes upstream **Tier 2** files into `.ntr-dev/template-sync/upstream/` and unified diffs into `.ntr-dev/template-sync/tier2.diff` (gitignored).
3. Writes a summary of **Tier 3** upstream changes into `.ntr-dev/template-sync/tier3-summary.txt` without touching any app-owned file.

### 3. Intelligently Merge Tier 2 Hybrid Files
Read `.ntr-dev/template-sync/tier2.diff` and compare each changed Tier 2 file against `.ntr-dev/template-sync/upstream/<file>`:
- Bring in new NTR-OS platform rules, CI improvements, Dockerfile hardening, and Make targets.
- **Preserve** the project's custom System ID, Go module path, extra `buf.yaml` dependencies, and project-specific instructions in `AGENTS.md` / `CLAUDE.md`.

### 4. Mark Synced, Refresh Local NTR-OS Core & CLI, and Verify
Record the new upstream commit SHA in `.ntr-template.json`:

```bash
./scripts/sync-template.sh --mark-synced
```

Then upgrade the local `ntr` CLI binary and pull the latest NTR-OS Core (Shell UI, sidebar, backend) + mirrored peer System container images into the local dev environment:

```bash
./ntr --upgrade-wrapper          # Windows PowerShell: .\ntr.ps1 --upgrade-wrapper
./ntr dev refresh-core           # pulls latest Core & peer images and recreates local dev containers without wiping DB data
```

If `buf.yaml` declares remote NTR-OS BSR dependencies (e.g. `registry.<instance>/ntr/core` or `.../ntr/business-core`), also refresh `.proto` contracts:

```bash
buf dep update && make proto-gen
```

Run the full closed verification loop before summarizing to the user:

```bash
./ntr lint .
opa test -v policies/
(cd ui && pnpm install --frozen-lockfile && pnpm build)
go test ./...
```

### 5. Summarize Clearly for the Developer
Report:
- Previous vs. new template commit SHA
- Tier 1 files refreshed automatically
- Tier 2 improvements merged (and custom edits preserved)
- Whether the `ntr` CLI binary, local Core/peer container images (`ntr dev refresh-core`), and BSR `.proto` deps were refreshed
- Any optional Tier 3 template patterns worth adopting (without forcing them)
