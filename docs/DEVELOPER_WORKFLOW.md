# NTR-OS Developer Workflow

This guide covers the complete end-to-end developer loop — from installing the `ntr` CLI to developing locally in a safe sandbox and publishing a release to your NTR-OS instance.

---

## 1. Zero-Install `ntr` CLI Wrapper (or Optional Global Install)

You do **not** need to pre-install anything to start using `ntr`:
- **macOS / Linux:** run `./ntr <command>` (all `Makefile` targets use `./ntr` automatically).
- **Windows:** run `.\ntr.ps1 <command>` (PowerShell) or `ntr.cmd <command>`.

On first run, if `ntr` is not already on your `PATH`, the wrapper automatically downloads the SHA-256-verified binary for your OS & architecture from NTR Hub (`https://hub.os.ntr.dev/cli/manifest.json`) into `.ntr-dev/bin/` (gitignored).

To install `ntr` globally on your machine instead (optional):
```bash
# macOS / Linux
curl -fsSL https://hub.os.ntr.dev/cli/install.sh | sh

# Windows PowerShell
irm https://hub.os.ntr.dev/cli/install.ps1 | iex

# Verify & update later
ntr version
ntr self-update
```

> **Prerequisites:** Go `1.26+`, Node.js `22+` + `pnpm`, Docker Desktop or OrbStack, `buf`, and `opa` (for `opa test -v policies/`).

---

## 2. Connect to Your NTR-OS Instance (Read-Only Developer API Key)

1. In your NTR-OS workspace, go to **Administration → IAM and API keys** and create a **Developer API Key** (`ntr_dev_...`).
   - Developer API keys are **strictly read-only** against the remote catalog/BSR/OCI registry — they **cannot** read or mutate production workspace data, so experimenting locally is 100% safe.
2. Authenticate once:
   ```bash
   ntr login https://os.your-instance.com
   ```
   This single command configures:
   - `ntr` CLI credentials
   - `buf` BSR authentication (`~/.netrc`) so `buf dep update` pulls Core + installed System `.proto` contracts directly from your instance
   - Docker OCI registry authentication (`~/.docker/config.json`) for pulling pre-built Core images and pushing System releases

3. Discover what Systems and `.proto` contracts are installed in your target NTR-OS instance:
   ```bash
   ntr catalog list
   ntr introspect --remote        # human-readable catalog, RPCs, events, UI slots & BSR deps
   ntr introspect --remote --json # machine-readable JSON for AI coding agents
   ```
   To publish your own System's `proto/` contracts to the instance's private BSR so other Systems can import them, run `make sync-protos` (`ntr catalog sync-protos .`).

---

## 3. Run the Sandboxed Local Dev Stack

You do **not** need a clone of the closed `ntr-os` core source repository. `make dev` boots a complete, isolated local NTR-OS Core environment on your machine using pre-built Core images:

```bash
# Terminal 1: Start local Core (Gateway, IAM, PDP, Control Plane, Realtime, PostgreSQL, NATS, Valkey, Mailpit)
make dev

# Terminal 2: Run your Go Connect-RPC backend on 127.0.0.1:9090 behind local ntr-pdp
make dev-backend

# Terminal 3: Start Vite HMR dev server on :5174 (proxied live inside http://localhost:8080)
make dev-ui
```

Open **http://localhost:8080** in your browser:
- Your System appears automatically on the far-left Systems Dock.
- Editing `ui/src/*` hot-reloads instantly via Vite HMR inside the real NTR-OS Shell.
- Editing `.proto` files automatically rebuilds `descriptors.pb` during `ntr dev` so the local gateway/PDP picks up new RPCs without manual restarts.
- Editing `policies/authz.rego`, `policies/roles.yaml`, or `system.ntr.yaml` hot-reloads within ~2 seconds.
- Local `NTR_DEV_SYSTEM_DIR` registration provides full parity for declared storage buckets, System settings schemas, and feature gates — matching production installs.
- Run `./ntr --upgrade-wrapper && ./ntr dev refresh-core` anytime to upgrade the CLI binary and pull fresh pre-built local Core + peer System container images (including Shell UI updates).
- Outbound emails are captured locally in Mailpit (never sent to real users).
- **Ignore `NTR Fleet` (`agencegro.com/apps/ntr-fleet`) and `Hub Console` (`ntr.os/apps/hub-console`):** Both are restricted platform-admin Systems that require production Hub/fleet credentials and intentionally do not operate in local developer environments. Ignore them completely (do not depend on them, troubleshoot them, or report local errors from them).

### Deterministic Mock Data Seeding
Implement `ntr.dev.v1.SeedService` using `ntr.NewDeterministicRand(...)` so teammates and AI agents can populate realistic test data locally with one click. NTR-OS Core **unconditionally blocks** `SeedService` outside `NTR_ENV=development`.

---

## 4. Protobuf Codegen, Linting & Policy Tests

Whenever you edit `.proto` files under `proto/`:
```bash
make proto-gen
```

Before every commit or release, run the closed verification loop:
```bash
ntr introspect .        # verify machine-readable System graph & RPC contracts
ntr lint .              # validate system.ntr.yaml, SVG icon safety, rolling DDL rules
opa test -v policies/   # run all OPA Rego authorization unit tests
go test ./...           # run Go backend unit tests
(cd ui && pnpm build)   # verify TypeScript types & static ESM bundle build
```

---

## 5. Safe Production Preview (`ntr preview`) & Release (`make release`)

### Versioning Rules (`ADR-43`)
- Keep `version: 0.0.1` in `system.ntr.yaml` while iterating pre-release.
- Once released past `0.0.1`, `ntr push` runs automated BSR contract diffing against your previous version:
  - **Breaking Protobuf change** (removed/renumbered field, type change, removed RPC) → requires **Major** bump (`1.0.0` → `2.0.0`).
  - **Additive Protobuf change** (new RPC, message, field, enum value) → requires at least **Minor** bump (`1.0.0` → `1.1.0`).
  - **Bug fix / UI / Rego tweak** (unchanged `.proto`) → **Patch** bump allowed (`1.0.0` → `1.0.1`).
- `min_core_version` uses caret Major compatibility (`^` — e.g., `0.0.1` targets Core `0.x.x`; `1.2.0` targets Core `1.2.x`–`1.x.x`).

### Private Canary Preview (Zero Risk to Team)
Test a new build inside a real NTR-OS instance visible **only to you** before promoting to GA:
```bash
ntr preview --ttl 4h
```

### Releasing and publishing a new version

Start with CLI 0.3.0 or later. Check `./ntr version` and update a cached wrapper with `./ntr --upgrade-wrapper`. Update a global CLI with `ntr self-update` if it takes precedence. Confirm your instance with `./ntr login https://your-instance.example`. Use `docker login <registry-host>` for the image registry or, for Google Artifact Registry, run `gcloud auth login` and `gcloud auth configure-docker <region>-docker.pkg.dev`. Keep credentials outside the Docker context and never send them in chat.

1. Choose a new SemVer and update both `system.version` and **every** `workloads.<name>.image` tag. Replace the template's example registry with the actual destination. Align `ui/package.json` when it follows the release. A tag such as `v1.2.3` matches version `1.2.3`.
2. Run `./ntr lint .` and `./ntr release . --dry-run`. The preview is offline. Check the repositories, build files and platforms before authorizing publication.
3. Run **one** of the paths below. `make release` invokes `./ntr release .`. It checks the catalog and runs applicable policy, Buf, UI and Go checks. Buildx pushes each distinct image once. The CLI compares its build digest with the registry before uploading the bundle and schemas. `--platform linux/amd64` is available for AMD64-only deployments.
4. Compare each printed pin with the one in the catalog. An unchanged set requires `--allow-unchanged-image` for a deliberate metadata-only release. Review unchanged workers individually when only some images change. A registered release awaits a separate administrator action in **Administration → Systems manager**.

```bash
# Complete release for the default shared Dockerfile
make release
```

For distinct images, name one Dockerfile per image. Use the same build context and include the /ntr metadata in the API image.

```bash
./ntr release . --dockerfile api=Dockerfile --dockerfile jobs=Dockerfile.jobs
```

For external builds, `./ntr push .` resolves and checks existing tags or immutable references using Docker credentials. It does **not** build or push an image. Supply an expected pin to catch tag changes between build and registration. For the shared-image template, this alternative requires yq v4 and jq.

```bash
# Alternative to make release for one shared image, using the exact manifest values.
set -eu
VER=$(yq -r '.system.version' system.ntr.yaml)
REF=$(yq -r '.workloads.api.image' system.ntr.yaml)
IMAGE=${REF%:*}
test "$REF" = "$IMAGE:$VER"
make lint test
buf build --as-file-descriptor-set -o descriptors.pb
docker buildx build --platform linux/amd64,linux/arm64 -t "$REF" --push .
DIGEST=$(docker buildx imagetools inspect "$REF" --format '{{json .Manifest}}' | jq -er .digest)
./ntr push . --image-digest "$IMAGE@$DIGEST"
```

For distinct prebuilt images use `./ntr push . --workload-image "api=$API_PIN" --workload-image "jobs=$JOBS_PIN"` with a full `repository@sha256:…` per workload, or omit both flags to resolve every image. The legacy `--image-digest` flag is only for a shared image. A bare hash is insufficient for the CLI.

After an interrupted run, inspect the catalog and the registry before retrying. An image upload can succeed before a later check fails. Never retag a registered version to change running code. To restore earlier code, verify migration compatibility and publish a new version from the known-good revision with matching tags. Use the previous immutable pins to check the result.

The System CI workflow verifies pull requests. A configured push to main targets staging and a matching version tag targets production. Set the corresponding `NTR_STAGING_INSTANCE_URL` and `NTR_STAGING_REGISTRY_HOST` or `NTR_PROD_INSTANCE_URL` and `NTR_PROD_REGISTRY_HOST`, and configure the `NTR_DEV_API_KEY` secret. The default job expects the manifest image host to match the configured registry. Configure separate registry credentials explicitly for external image hosts. Leave both variables unset for verification only.

---

## 6. Syncing Improvements from the Public NTR-OS Template

Whenever new NTR-OS SDKs, UI bridge typings, agent skills, or CI improvements land in `AgenceGro/ntr-os-system-template`, pull them safely without overwriting your System's own code:

```bash
./scripts/sync-template.sh --check          # read-only preview of upstream commits & file tiers
make sync-template                          # auto-update Tier 1 platform files + stage Tier 2 smart-merge diffs
./scripts/sync-template.sh --mark-synced    # update .ntr-template.json once Tier 2 merges are verified
```

Or simply ask your AI coding agent: **"Sync this project from the latest NTR-OS template"** — it will automatically follow [`.agents/skills/ntr-sync-template/SKILL.md`](../.agents/skills/ntr-sync-template/SKILL.md), merge hybrid files intelligently, and run the full verification suite.
