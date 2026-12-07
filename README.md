# NTR-OS System Template

Official starter repository for building a dynamically loadable **NTR-OS System** (Go backend + Protobuf/Connect-RPC + OPA Rego v1 + PostgreSQL migrations + React/TypeScript static ESM UI + custom per-layer animated SVG rail icon).

## Quickstart

1. Click **"Use this template"** on GitHub to create your System repository.
2. Replace `acme.internal/ntr/starter` with your unique System ID (`<domain>/<namespace>/<name>`) in:
   - `system.ntr.yaml`
   - `buf.yaml` & `proto/`
   - `CLAUDE.md`
3. Validate everything locally:
   ```bash
   ntr lint
   opa test -v policies/
   ```
4. Authenticate with your instance's **Developer API Key** and publish:
   ```bash
   export NTR_DEV_API_KEY="ntr_dev_..."
   export BUF_TOKEN="$NTR_DEV_API_KEY"
   ntr push --registry https://registry.your-instance.com --control-plane https://cp.your-instance.com
   ```
   Your release will appear as **Registered** in NTR-OS Systems Manager, ready for an Instance Admin to approve any declared egress hosts and click **Install**.
