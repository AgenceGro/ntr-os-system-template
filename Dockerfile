# Multi-stage minimal static Go binary for NTR-OS System workloads
FROM golang:1.26-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /out/server /server
USER nonroot:nonroot
# NTR-OS Systems bind strictly to 127.0.0.1:9090 behind the unmodifiable ntr-pdp sidecar.
ENV NTR_BIND_ADDR=127.0.0.1:9090
ENTRYPOINT ["/server"]
