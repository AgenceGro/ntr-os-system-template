# NTR-OS System Template

Official starter repository for building a dynamically loadable **NTR-OS System** (Go backend + Protobuf/Connect-RPC + OPA Rego v1 + PostgreSQL migrations + React/TypeScript static ESM UI + custom per-layer animated SVG rail icon).

## Quickstart

1. Click **"Use this template"** on GitHub to create your System repository.
2. Replace `acme.internal/ntr/starter` with your unique System ID (`<domain>/<namespace>/<name>`) in:
   - `system.ntr.yaml`
   - `go.mod` & `internal/items/service.go`
   - `buf.yaml` & `proto/`
   - `CLAUDE.md`
3. Authenticate against your deployed NTR-OS instance (one command configures `ntr`, `buf` via `~/.netrc`, and Docker multi-arch pulls via `~/.docker/config.json`):
   ```bash
   ntr login https://os.your-instance.com
   ntr catalog list
   ntr introspect --remote
   ```
4. Boot the thin local NTR-OS Core stack (Docker Compose) and run your Go + Vite code natively with instant hot reload:
   ```bash
   ntr dev up .
   go run ./cmd/server        # binds strictly to 127.0.0.1:9090 behind ntr-pdp
   cd ui && pnpm dev          # Vite HMR on http://localhost:5174
   ```
5. Validate everything locally:
   ```bash
   make lint
   make test
   ```
6. Publish your multi-arch release (`linux/amd64` + `linux/arm64`) to your NTR-OS Instance Registry:
   ```bash
   ntr push .
   ```
   Your release will appear as **Registered** in NTR-OS Systems Manager, ready for an Instance Admin to approve any declared egress hosts and click **Install**.
