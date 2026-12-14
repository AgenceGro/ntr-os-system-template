// Package ntrclient provides a zero-Core-dependency Connect-RPC peer client helper for
// standalone NTR-OS Systems. It resolves NTR_PDP_URL / NTR_GATEWAY_URL automatically,
// enforces binary Connect-RPC protobuf encoding (connect.WithProtoBinary()), and
// propagates caller identity headers across System-to-System RPC hops.
package ntrclient

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/proto"
)

const (
	HeaderAuthorization = "Authorization"
	HeaderCookie        = "Cookie"
	HeaderInternalJWT   = "X-Ntr-Internal-Jwt"
	HeaderSub           = "X-Ntr-Sub"
	HeaderActorSub      = "X-Ntr-Actor-Sub"
	HeaderCallerSystem  = "X-Ntr-Caller-System"
	HeaderTargetSystem  = "X-Ntr-Target-System"
	HeaderLocale        = "X-Ntr-Locale"

	defaultBaseURL = "http://127.0.0.1:8444"
)

var propagatedIdentityHeaders = []string{
	HeaderAuthorization,
	HeaderCookie,
	HeaderInternalJWT,
	HeaderSub,
	HeaderActorSub,
	HeaderCallerSystem,
	HeaderLocale,
}

type incomingHeadersKey struct{}

// WithIncomingHeaders stores a defensive copy of incoming HTTP/Connect headers in ctx
// so downstream ForwardIdentity and PeerTransport calls can propagate caller identity.
func WithIncomingHeaders(ctx context.Context, hdr http.Header) context.Context {
	if ctx == nil {
		ctx = context.Background()
	}
	if len(hdr) == 0 {
		return ctx
	}
	return context.WithValue(ctx, incomingHeadersKey{}, hdr.Clone())
}

// IncomingHeadersFromContext extracts previously stored incoming headers from ctx (or nil).
func IncomingHeadersFromContext(ctx context.Context) http.Header {
	if ctx == nil {
		return nil
	}
	hdr, _ := ctx.Value(incomingHeadersKey{}).(http.Header)
	return hdr
}

// LocaleFromContext returns the BCP-47 locale tag from X-Ntr-Locale captured in ctx (defaulting to "en").
func LocaleFromContext(ctx context.Context) string {
	if hdr := IncomingHeadersFromContext(ctx); len(hdr) > 0 {
		if loc := strings.TrimSpace(hdr.Get(HeaderLocale)); loc != "" {
			return loc
		}
	}
	return "en"
}

// IdentityInterceptor is a Connect-RPC unary server interceptor that automatically attaches
// incoming request headers to ctx so handlers can call ForwardIdentity(ctx, req) or
// NewPeerClient(ctx, targetSystemID) with zero manual header plumbing.
func IdentityInterceptor() connect.UnaryInterceptorFunc {
	return func(next connect.UnaryFunc) connect.UnaryFunc {
		return func(ctx context.Context, req connect.AnyRequest) (connect.AnyResponse, error) {
			if req != nil {
				ctx = WithIncomingHeaders(ctx, req.Header())
			}
			return next(ctx, req)
		}
	}
}

// normalizeBaseURL trims whitespace and trailing slashes and prepends http://
// when given a bare host:port value such as NTR_PDP_ADDR=127.0.0.1:8444.
func normalizeBaseURL(raw string) string {
	v := strings.TrimSpace(raw)
	if v == "" {
		return ""
	}
	if !strings.Contains(v, "://") {
		v = "http://" + v
	}
	return strings.TrimRight(v, "/")
}

// ResolveBaseURL resolves the outbound Connect-RPC base URL for calling Core or peer Systems.
// Precedence: NTR_PDP_URL -> NTR_GATEWAY_URL -> NTR_PDP_LOCAL_URL -> NTR_PDP_ADDR -> http://127.0.0.1:8444.
// Preferring NTR_GATEWAY_URL over NTR_PDP_ADDR ensures Kubernetes System pods route peer System
// and Core IAM RPCs through the in-cluster Gateway rather than the local Phase 2 PDP listener.
func ResolveBaseURL(_ string) string {
	for _, envKey := range []string{
		"NTR_PDP_URL",
		"NTR_GATEWAY_URL",
		"NTR_PDP_LOCAL_URL",
		"NTR_PDP_ADDR",
	} {
		if v := normalizeBaseURL(os.Getenv(envKey)); v != "" {
			return v
		}
	}
	return defaultBaseURL
}

// PeerTransport is an http.RoundTripper that propagates NTR-OS caller identity headers
// (Authorization, Cookie, X-Ntr-Internal-Jwt, X-Ntr-Sub, X-Ntr-Caller-System) and target
// routing metadata onto outbound peer System RPC requests without mutating caller requests.
type PeerTransport struct {
	Base           http.RoundTripper
	TargetSystemID string
	CallerSystemID string
	DefaultHeaders http.Header
}

// RoundTrip clones req, propagates identity headers from req.Context() and DefaultHeaders
// (preserving any headers explicitly set on req), and delegates to Base.
func (t *PeerTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	clone := req.Clone(req.Context())
	if clone.Header == nil {
		clone.Header = make(http.Header)
	}

	// 1. Propagate live per-request context headers first.
	if ctxHdr := IncomingHeadersFromContext(req.Context()); len(ctxHdr) > 0 {
		copyIdentityHeaders(clone.Header, ctxHdr)
	}
	// 2. Fall back to headers captured when PeerClient was constructed.
	if len(t.DefaultHeaders) > 0 {
		copyIdentityHeaders(clone.Header, t.DefaultHeaders)
	}

	// 3. Ensure X-Ntr-Caller-System is always set when known.
	if clone.Header.Get(HeaderCallerSystem) == "" {
		caller := strings.TrimSpace(t.CallerSystemID)
		if caller == "" {
			caller = strings.TrimSpace(os.Getenv("NTR_SYSTEM_ID"))
		}
		if caller != "" {
			clone.Header.Set(HeaderCallerSystem, caller)
		}
	}

	// 4. Attach optional X-Ntr-Target-System hint when configured.
	if target := strings.TrimSpace(t.TargetSystemID); target != "" && clone.Header.Get(HeaderTargetSystem) == "" {
		clone.Header.Set(HeaderTargetSystem, target)
	}

	base := t.Base
	if base == nil {
		base = http.DefaultTransport
	}
	return base.RoundTrip(clone)
}

// ForwardIdentityHeaders copies NTR-OS caller identity headers from ctx onto dst without
// overwriting headers already explicitly set on dst.
func ForwardIdentityHeaders(ctx context.Context, dst http.Header) {
	if dst == nil {
		return
	}
	if ctxHdr := IncomingHeadersFromContext(ctx); len(ctxHdr) > 0 {
		copyIdentityHeaders(dst, ctxHdr)
	}
	if dst.Get(HeaderCallerSystem) == "" {
		if sysID := strings.TrimSpace(os.Getenv("NTR_SYSTEM_ID")); sysID != "" {
			dst.Set(HeaderCallerSystem, sysID)
		}
	}
}

// ForwardIdentity propagates NTR-OS caller identity headers (Authorization, Cookie,
// X-Ntr-Internal-Jwt, X-Ntr-Sub, X-Ntr-Caller-System) from ctx onto req and returns req.
func ForwardIdentity[T any](ctx context.Context, req *connect.Request[T]) *connect.Request[T] {
	if req == nil {
		return nil
	}
	ForwardIdentityHeaders(ctx, req.Header())
	return req
}

func copyIdentityHeaders(dst, src http.Header) {
	for _, key := range propagatedIdentityHeaders {
		if dst.Get(key) != "" {
			continue
		}
		if vals := src.Values(key); len(vals) > 0 {
			copied := make([]string, len(vals))
			copy(copied, vals)
			dst[http.CanonicalHeaderKey(key)] = copied
		}
	}
}

// PeerClient bundles a resolved peer base URL, an HTTP client backed by PeerTransport,
// and binary Connect-RPC client options (connect.WithProtoBinary()).
type PeerClient struct {
	TargetSystemID string
	BaseURL        string
	HTTPClient     *http.Client
	ConnectOptions []connect.ClientOption
}

// protoBinaryCodec enforces binary Connect-RPC protobuf serialization ("application/proto"),
// matching NTR-OS's binary-protobuf-only wire contract across all System-to-System hops.
type protoBinaryCodec struct{}

func (protoBinaryCodec) Name() string { return "proto" }

func (protoBinaryCodec) Marshal(msg any) ([]byte, error) {
	pm, ok := msg.(proto.Message)
	if !ok {
		return nil, fmt.Errorf("ntrclient: %T does not implement proto.Message", msg)
	}
	return proto.Marshal(pm)
}

func (protoBinaryCodec) Unmarshal(data []byte, msg any) error {
	pm, ok := msg.(proto.Message)
	if !ok {
		return fmt.Errorf("ntrclient: %T does not implement proto.Message", msg)
	}
	return proto.Unmarshal(data, pm)
}

// WithProtoBinary returns a Connect ClientOption that explicitly enforces binary Connect-RPC
// protobuf encoding ("application/proto").
func WithProtoBinary() connect.ClientOption {
	return connect.WithCodec(protoBinaryCodec{})
}

// NewPeerClient creates a pre-configured PeerClient targeting targetSystemID (e.g.
// "ntr.os/apps/business-core"). It resolves NTR_PDP_URL / NTR_GATEWAY_URL, enforces binary
// Connect-RPC protobuf encoding (application/proto), and propagates identity headers
// from ctx (and per-call request contexts) automatically via PeerTransport.
func NewPeerClient(ctx context.Context, targetSystemID string, extraOpts ...connect.ClientOption) *PeerClient {
	var defaultHdr http.Header
	if ctxHdr := IncomingHeadersFromContext(ctx); len(ctxHdr) > 0 {
		defaultHdr = make(http.Header)
		copyIdentityHeaders(defaultHdr, ctxHdr)
	}

	transport := &PeerTransport{
		Base:           http.DefaultTransport,
		TargetSystemID: strings.TrimSpace(targetSystemID),
		CallerSystemID: strings.TrimSpace(os.Getenv("NTR_SYSTEM_ID")),
		DefaultHeaders: defaultHdr,
	}

	// Place WithProtoBinary() last so binary Connect-RPC protobuf is always enforced.
	opts := make([]connect.ClientOption, 0, len(extraOpts)+1)
	opts = append(opts, extraOpts...)
	opts = append(opts, WithProtoBinary())

	return &PeerClient{
		TargetSystemID: strings.TrimSpace(targetSystemID),
		BaseURL:        ResolveBaseURL(targetSystemID),
		HTTPClient: &http.Client{
			Transport: transport,
			Timeout:   15 * time.Second,
		},
		ConnectOptions: opts,
	}
}

// ConnectClient instantiates any generated Connect-RPC client constructor using p's
// PeerTransport-backed HTTPClient, resolved BaseURL, and binary protobuf ClientOptions.
//
// Example:
//
//	peer := ntrclient.NewPeerClient(ctx, "ntr.os/apps/business-core")
//	parties := ntrclient.ConnectClient(peer, businessv1connect.NewPartyServiceClient)
func ConnectClient[C any](p *PeerClient, constructor func(connect.HTTPClient, string, ...connect.ClientOption) C) C {
	return constructor(p.HTTPClient, p.BaseURL, p.ConnectOptions...)
}
