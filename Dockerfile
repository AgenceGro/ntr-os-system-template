# syntax=docker/dockerfile:1

# Stage 1: Build System micro-frontend ESM bundle (embedded into Go binary)
FROM node:22-alpine AS ui-builder
WORKDIR /ui
RUN corepack enable && corepack prepare pnpm@10.6.5 --activate
COPY ui/package.json ui/pnpm-workspace.yaml* ui/pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install
COPY ui/ ./
RUN pnpm build && if [ -d locales ]; then mkdir -p dist/locales && cp -r locales/. dist/locales/; fi

# Stage 2: Build minimal static Go binary with embedded UI bundle
FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS go-builder
ARG TARGETOS=linux
ARG TARGETARCH=amd64
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=ui-builder /ui/dist ./ui/dist
RUN CGO_ENABLED=0 GOOS=${TARGETOS} GOARCH=${TARGETARCH} go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# Stage 3: Minimal distroless runtime embedding /ntr/* metadata & proto layer
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=go-builder /out/server /server
COPY system.ntr.yaml /ntr/system.yaml
COPY descriptors.pb /ntr/descriptors.pb
COPY policies/roles.yaml /ntr/roles.yaml
COPY ui/assets/icon.svg /ntr/icon.svg
COPY migrations/ /ntr/migrations/
COPY policies/ /ntr/policies/
COPY proto/ /ntr/proto/
USER nonroot:nonroot
# NTR-OS Systems bind strictly to 127.0.0.1:9090 behind the unmodifiable ntr-pdp sidecar.
ENV NTR_BIND_ADDR=127.0.0.1:9090
ENTRYPOINT ["/server"]
