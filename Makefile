.PHONY: ui-build proto-gen proto-lint lint build test dev dev-remote dev-backend dev-ui sync-protos sync-template push release release-plan

# Uses the repo's zero-install ./ntr wrapper (auto-downloads SHA-256-verified CLI if `ntr` isn't on PATH)
NTR ?= ./ntr

proto-gen:
	buf generate

proto-lint:
	buf lint

lint: proto-lint
	$(NTR) lint .

ui-build:
	cd ui && pnpm install --frozen-lockfile && pnpm build

build: ui-build
	go build ./...

test: ui-build
	go test -race ./...
	opa test -v policies/

# Boots the turnkey local NTR-OS Core stack (Postgres + db-init + NATS + Valkey + Core Shell + ntr-pdp + outbox relay)
dev:
	$(NTR) dev up .

# Lightweight remote dev bridge: mounts your local System inside the live remote NTR-OS Shell & proxies Core + Business Core RPCs
dev-remote:
	$(NTR) dev up --remote .

# Runs your System Go backend natively on 127.0.0.1:9090 with DATABASE_URL & NTR_GATEWAY_URL auto-loaded
dev-backend:
	set -a && [ -f .ntr-dev/system.env ] && . ./.ntr-dev/system.env && set +a && go run ./cmd/server

# Runs Vite HMR on :5174, reverse-proxied live into the NTR-OS Core Web Shell on http://localhost:8080
dev-ui:
	cd ui && pnpm dev

# Publishes this System's proto/ directory into the logged-in NTR-OS instance's private BSR
sync-protos:
	$(NTR) catalog sync-protos .

# Pulls upstream improvements from AgenceGro/ntr-os-system-template (Tier 1 auto-update + Tier 2 smart-merge diffs)
sync-template:
	./scripts/sync-template.sh

# Verify and register prebuilt images only. Never builds or pushes a container.
# Example: make push IMAGE_DIGEST=registry.example.org/team/api@sha256:...
# Equivalent: ./ntr push . --image-digest "$$IMAGE@$$DIGEST"
push: lint test
	$(NTR) push . $(if $(IMAGE_DIGEST),--image-digest "$(IMAGE_DIGEST)")

release-plan:
	$(NTR) release . --dry-run

# Build and push all images, then register the immutable release.
release:
	$(NTR) release .
