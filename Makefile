.PHONY: proto-gen proto-lint lint build test dev dev-backend dev-ui push

proto-gen:
	buf generate

proto-lint:
	buf lint

lint: proto-lint
	ntr lint .

build:
	go build ./...

test:
	go test -race ./...
	opa test -v policies/

# Boots the turnkey local NTR-OS Core stack (Postgres + db-init + NATS + Valkey + Core Shell + ntr-pdp + outbox relay)
dev:
	ntr dev up .

# Runs your System Go backend natively on 127.0.0.1:9090 with DATABASE_URL & NTR_PDP_LOCAL_URL auto-loaded
dev-backend:
	set -a && [ -f .ntr-dev/system.env ] && . ./.ntr-dev/system.env && set +a && go run ./cmd/server

# Runs Vite HMR on :5174, reverse-proxied live into the NTR-OS Core Web Shell on http://localhost:8080
dev-ui:
	cd ui && pnpm dev

push: lint test
	ntr push .
