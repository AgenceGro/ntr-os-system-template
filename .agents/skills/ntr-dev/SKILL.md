---
name: ntr-dev
description: NTR-Dev — Run, reuse, hot-attach, seed, and troubleshoot the shared local NTR-OS developer environment (~/.ntr/local on http://localhost:8080) across Core and all System repos without unnecessary Docker rebuilds. Use whenever starting or checking local NTR-OS, attaching Core Shell or System Vite HMR, running a local Go System backend, rebuilding Core backend containers, seeding/resetting mock data, or switching local dev personas.
---

# NTR-Dev — Shared Local NTR-OS Environment & Hot-Reload Playbook

Use this playbook whenever you need a live local NTR-OS instance to develop, test, or visually verify **Core** (`ntr-os`) or **any System** (`systems/*` or external System repos).

All local development shares **one persistent, reusable machine-wide stack** at **`~/.ntr/local`** (Docker Compose project `ntr-local`) served on **`http://localhost:8080`**, mirrored from the developer's logged-in NTR-OS instance (`ntr login`) and seeded with realistic Core + System mock data.

---

## 1. Reuse-First Rule (Always Check Before Booting)

Never spin up a second stack or recreate Docker containers if local NTR-OS is already healthy:

```bash
# Fast health & override check (~50ms):
curl -sf http://localhost:8080/healthz && ntr dev status
```

- **If healthy:** Reuse it immediately (0s startup) and jump straight to **Section 2** to hot-attach the slice you are editing.
- **If not running:** Boot the shared stack once:
  ```bash
  # Boot infrastructure + mirrored Systems + automatic first-boot seeding:
  ntr dev up --infra-only
  # Core maintainers booting from local source images:
  ntr dev up --infra-only --local-build /path/to/ntr-os
  ```
- First boot automatically mirrors all installed Systems from `ntr login`, applies migrations, seeds Core (7 internal/external personas with avatars, roles, notifications, pins) and runs every System's `ntr.dev.v1.SeedService/Seed` in DAG order. Seeded data persists in named Docker volumes (`ntr_local_pgdata`, `ntr_local_minio`) until you explicitly run `ntr dev reset`.

---

## 2. Sub-Second Frontend Hot-Reload (Zero Docker Rebuilds)

`ntr-gateway` and `ntr-core-services` watch `~/.ntr/local/overrides/dev-overrides.json` live in `NTR_ENV=development`. **Never rebuild a Docker image just to test frontend changes.**

### A. Editing Core Shell (`ui/shell` or `@ntr-os/ui`)
From the `ntr-os` repo root:
```bash
ntr dev attach .
```
- Starts Vite HMR on `:5173` and writes `shell_dev_url: "http://host.docker.internal:5173"` to `dev-overrides.json`.
- **`http://localhost:8080`** immediately proxies Shell routes + Vite HMR WebSockets to `:5173` (and falls back cleanly to the container's static Shell when detached).
- Open **`http://localhost:8080/@ntr-ui`** to browse `@ntr-os/ui` primitives inside the real Shell, or **`http://localhost:8080/@ntr-ui/lab`** to iterate on isolated component variations (`ui/shell/src/dev/NtrUiLab.tsx`).

### B. Editing a System Frontend Only (`--ui-only`)
From any System repo (`systems/notes`, `systems/business-core`, or an external System repo):
```bash
ntr dev attach . --ui-only
```
- Starts Vite HMR on `:5174` (with `NTR_DEV_UI_BASE=/assets/systems/<hash>/`), registers `ui_proxy_url` + `entry_path: "src/index.tsx"` in `dev-overrides.json`.
- The System's existing mirrored Go backend container keeps serving live seeded data untouched — **zero Docker restarts, zero backend rebuilds**.

### C. Editing a System Full-Stack (Go Backend + UI, or Brand-New Unpublished System)
```bash
ntr dev attach .
```
- Ensures the System's Postgres DB (`sys_<hash>`) and migrations are applied idempotently on the shared local Postgres.
- Starts a lightweight `pdp-dev-<hash>` sidecar overlay bridging `host.docker.internal:9090`, registers its manifest/policies in `~/.ntr/local/attached/<hash>/`, and supervises host `go run ./cmd/server` + Vite HMR + `.proto` descriptor regeneration.

### D. Simultaneous Multi-Repo + Core Local Dev (Zero Port Collisions)
Every repo attached via `ntr dev attach .` gets a **deterministic, collision-free port** (Core Shell on `:5173`, each System UI in `5200–5899`, each System Go backend in `9100–9899` derived from its `system_id` hash). You can work on Core and multiple Systems at the same time onto the same `http://localhost:8080`:

- **Separate terminals / concurrent agents:**
  - Terminal 1 (`ntr-os`): `ntr dev attach .` (Core Shell HMR `:5173`; run `ntr dev rebuild-core . --services=ntr-core-services` after Core Go edits)
  - Terminal 2 (`ntr-os-tickets`): `ntr dev attach .` (full-stack Go + Vite HMR)
  - Terminal 3 (`ntr-os-comms`): `ntr dev attach . --ui-only` (Vite HMR only; mirrored backend untouched)
- **Single-command workspace manifest (`~/.ntr/local/workspace.yaml`):**
  ```yaml
  core: ~/Code/ntr-os
  systems:
    - path: ~/Code/ntr-os-tickets
      mode: ui-only
    - path: ~/Code/ntr-os-comms
      mode: full-stack
  ```
  Run `ntr dev up --workspace` to boot/reuse `~/.ntr/local` and attach all listed repos in one command (`Ctrl+C` detaches all cleanly).
- **Live Dev HUD & Self-Healing Fallback:**
  - Attached System icons in the App Dock show a subtle **tinted orange border**; hovering reveals live port, mode, and attachment state.
  - Click the bottom-left **DEV** pill in the App Dock to inspect live attached slices, switch seeded personas in 1 click, or prune stale overrides.
  - If a host Vite server stops unexpectedly, `ntr-gateway` automatically falls back to the mirrored container's `entry.js` instead of returning 502.

### E. Detaching Overrides
- Stopping `ntr dev attach` (`Ctrl+C`) automatically removes its entry from `dev-overrides.json`.
- If running Vite/Go manually or cleaning up stale overrides:
  ```bash
  ntr dev attach . --no-supervise   # register override without supervising foreground process
  ntr dev detach .                  # detach current repo
  ntr dev detach --all              # restore all container builds
  ```

---

## 3. Backend Iteration

- **System Go backend:** Run natively on the host via `ntr dev attach .` (or restart `go run ./cmd/server` with `.ntr-dev/system.env`).
- **Core Go services (`ntr-gateway`, `ntr-core-services`, `ntr-iam`, `ntr-realtime`, `ntr-control-plane`):** Rebuilding the local Core Docker image and recreating only Core containers is the expected workflow — **Postgres, seeded data, and mirrored Systems stay intact**:
  ```bash
  # Rebuild Core image & recreate all Core service containers:
  ntr dev rebuild-core .

  # Or recreate only the service(s) you changed:
  ntr dev rebuild-core . --services=ntr-gateway,ntr-core-services

  # Include PDP or Outbox Relay if you modified cmd/ntr-pdp or cmd/ntr-outbox-relay:
  ntr dev rebuild-core . --with-pdp --with-outbox
  ```

---

## 4. Dev Quick-Login & Persona Switching (`/_ntr/dev/login`)

Strictly enabled in `NTR_ENV=development` (returns `404` outside local dev):

```text
http://localhost:8080/_ntr/dev/login?next=/notes
http://localhost:8080/_ntr/dev/login?email=claire.dubois@ntr.local&next=/admin/iam
http://localhost:8080/_ntr/dev/login?email=guest@acme.test&next=/notes
```

- Mints a real `ntr_session` HttpOnly cookie and redirects directly to `next` (defaults to `admin@ntr.local` -> `/`).
- Standard `/login` and unauthenticated public share routes (`/s/<token>`) remain 100% testable whenever you visit them directly.
- Seeded dev personas (all password `ntr-dev-admin`):
  - `admin@ntr.local` — Instance Admin (default)
  - `claire.dubois@ntr.local` — Internal Admin
  - `marc.tremblay@ntr.local`, `sofia.chen@ntr.local`, `lucas.moreau@ntr.local`, `amira.hassan@ntr.local`, `david.patel@ntr.local` — Internal Team
  - `guest@acme.test` — External Guest (for testing guest isolation & scoped permissions)

---

## 5. Seeding, Reset & Local Support Ports

| Task | Command / URL |
| :--- | :--- |
| Re-run idempotent Core + System seeding | `ntr dev seed` (or `--profile=minimal`) |
| Stop containers (keep seeded volumes) | `ntr dev down` |
| Wipe volumes & start completely clean | `ntr dev reset && ntr dev up --infra-only` |
| Inspect outgoing local emails (Mailpit) | `http://localhost:8025` |
| Local Postgres | `postgres://ntr:ntr@127.0.0.1:5432/ntr_core` |
| Local MinIO Console | `http://localhost:9001` (`ntradmin` / `ntradmin-local`) |
| Inspect active overrides | `cat ~/.ntr/local/overrides/dev-overrides.json` |

---

## 6. Quick Troubleshooting

1. **Changes in `ui/shell` or `systems/*/ui` aren't showing at `http://localhost:8080`:**
   - Run `ntr dev status` and confirm `Core Shell HMR` or the System's `ui_proxy_url` is active in `dev-overrides.json` and the host Vite process is running.
   - Ensure System `ui/vite.config.ts` uses `ntrShellDevExternals` (externalizing `react`, `react-dom`, `@ntr-os/ui`, `@ntr-os/sdk` to `/shared/*.js`) and `server.allowedHosts: true`.
2. **Stale override pointing at a dead port:**
   - `ntr-gateway` automatically falls back to static `/usr/share/ntr-shell` for Core Shell, or run `ntr dev detach --all` to reset all overrides cleanly.
3. **Need a fresh mirror of newly installed Systems from your remote instance:**
   - Run `ntr dev up --infra-only --recreate` (preserves Postgres volumes while refreshing `~/.ntr/local/peers/` and `docker-compose.yml`).
