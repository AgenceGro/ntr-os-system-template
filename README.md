# NTR-OS System Template

Official starter repository for building a dynamically loadable **NTR-OS System** (Go Connect-RPC backend + PostgreSQL + Transactional Outbox + OPA Rego v1 + React/TypeScript static ESM UI + custom per-layer animated SVG rail icon).

## Quickstart

1. Click **"Use this template"** on GitHub to create your System repository.
2. Replace `acme.internal/ntr/starter` with your unique System ID (`<domain>/<namespace>/<name>`) in:
   - `system.ntr.yaml`
   - `go.mod` & `internal/items/service.go`
   - `buf.yaml`, `buf.gen.yaml`, & `proto/`
   - `CLAUDE.md`
3. Authenticate against your deployed NTR-OS instance (one command configures `ntr`, `buf` via `~/.netrc`, and Docker multi-arch pulls via `~/.docker/config.json`):
   ```bash
   ntr login https://os.your-instance.com
   ntr catalog list
   ntr introspect --remote
   ```
4. Boot the turnkey local NTR-OS Core stack (no `ntr-os` source clone required):
   ```bash
   make dev          # pulls pre-built Core images, creates sys_<hash> DB + _ntr.outbox, runs /migrations/*.sql, mounts Core Shell on http://localhost:8080
   make dev-backend  # loads .ntr-dev/system.env and runs your Go Connect-RPC server strictly on 127.0.0.1:9090 behind ntr-pdp
   make dev-ui       # starts Vite HMR on :5174, reverse-proxied live inside the Core Web Shell
   ```
   Open **http://localhost:8080** — your System's custom animated SVG icon appears automatically on the **Systems Dock**, and editing `policies/authz.rego`, `policies/roles.yaml`, or `system.ntr.yaml` hot-reloads within 2 seconds.
5. Regenerate Protobuf & Connect-RPC stubs after editing `proto/`:
   ```bash
   make proto-gen
   ```
6. Validate everything locally:
   ```bash
   make lint
   make test
   ```
7. Publish your multi-arch release (`linux/amd64` + `linux/arm64`) to your NTR-OS Instance Registry:
   ```bash
   make push
   ```
   Your release appears as **Registered** in NTR-OS Systems Manager, ready for an Instance Admin to approve declared egress hosts and click **Install**.
