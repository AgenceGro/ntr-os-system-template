package ntrclient

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/types/known/emptypb"
)

func TestResolveBaseURLPrecedence(t *testing.T) {
	t.Setenv("NTR_PDP_URL", "")
	t.Setenv("NTR_PDP_LOCAL_URL", "")
	t.Setenv("NTR_PDP_ADDR", "")
	t.Setenv("NTR_GATEWAY_URL", "")

	if got := ResolveBaseURL("ntr.os/apps/business-core"); got != "http://127.0.0.1:8444" {
		t.Fatalf("expected default PDP URL, got %q", got)
	}

	// Bare host:port NTR_PDP_ADDR must be normalized with http:// scheme.
	t.Setenv("NTR_PDP_ADDR", "127.0.0.1:8444")
	if got := ResolveBaseURL("ntr.os/apps/business-core"); got != "http://127.0.0.1:8444" {
		t.Fatalf("expected normalized NTR_PDP_ADDR URL, got %q", got)
	}

	t.Setenv("NTR_PDP_LOCAL_URL", "http://127.0.0.1:9444/")
	if got := ResolveBaseURL("ntr.os/apps/business-core"); got != "http://127.0.0.1:9444" {
		t.Fatalf("expected NTR_PDP_LOCAL_URL over NTR_PDP_ADDR, got %q", got)
	}

	// NTR_GATEWAY_URL takes precedence over local PDP listener addresses (NTR-87).
	t.Setenv("NTR_GATEWAY_URL", "http://ntr-gateway:8080/")
	if got := ResolveBaseURL("ntr.os/apps/business-core"); got != "http://ntr-gateway:8080" {
		t.Fatalf("expected gateway URL over PDP local addresses, got %q", got)
	}

	t.Setenv("NTR_PDP_URL", "http://pdp-custom:8443/")
	if got := ResolveBaseURL("ntr.os/apps/business-core"); got != "http://pdp-custom:8443" {
		t.Fatalf("expected explicit NTR_PDP_URL to take precedence, got %q", got)
	}
}

func TestForwardIdentityPropagatesAllHeadersWithoutOverwriting(t *testing.T) {
	t.Setenv("NTR_SYSTEM_ID", "acme.internal/apps/tasks")

	inHdr := http.Header{}
	inHdr.Set(HeaderAuthorization, "Bearer dev-token")
	inHdr.Set(HeaderCookie, "ntr_session=abc123")
	inHdr.Set(HeaderInternalJWT, "eyJ.internal.jwt")
	inHdr.Set(HeaderSub, "principal:alice")

	ctx := WithIncomingHeaders(context.Background(), inHdr)

	req := connect.NewRequest(&emptypb.Empty{})
	req.Header().Set(HeaderSub, "principal:explicit-override")
	ForwardIdentity(ctx, req)

	if got := req.Header().Get(HeaderAuthorization); got != "Bearer dev-token" {
		t.Fatalf("expected Authorization propagated, got %q", got)
	}
	if got := req.Header().Get(HeaderCookie); got != "ntr_session=abc123" {
		t.Fatalf("expected Cookie propagated, got %q", got)
	}
	if got := req.Header().Get(HeaderInternalJWT); got != "eyJ.internal.jwt" {
		t.Fatalf("expected X-Ntr-Internal-Jwt propagated, got %q", got)
	}
	if got := req.Header().Get(HeaderSub); got != "principal:explicit-override" {
		t.Fatalf("expected explicit X-Ntr-Sub preserved, got %q", got)
	}
	if got := req.Header().Get(HeaderCallerSystem); got != "acme.internal/apps/tasks" {
		t.Fatalf("expected X-Ntr-Caller-System from NTR_SYSTEM_ID, got %q", got)
	}
}

func TestNewPeerClientEnforcesBinaryProtoAndPropagatesIdentity(t *testing.T) {
	t.Setenv("NTR_SYSTEM_ID", "acme.internal/apps/tasks")

	var gotContentType string
	var gotAuth, gotCookie, gotInternalJWT, gotSub, gotCaller, gotTarget string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotContentType = r.Header.Get("Content-Type")
		gotAuth = r.Header.Get(HeaderAuthorization)
		gotCookie = r.Header.Get(HeaderCookie)
		gotInternalJWT = r.Header.Get(HeaderInternalJWT)
		gotSub = r.Header.Get(HeaderSub)
		gotCaller = r.Header.Get(HeaderCallerSystem)
		gotTarget = r.Header.Get(HeaderTargetSystem)
		_, _ = io.ReadAll(r.Body)
		w.Header().Set("Content-Type", "application/proto")
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	t.Setenv("NTR_PDP_URL", srv.URL)

	inHdr := http.Header{}
	inHdr.Set(HeaderAuthorization, "Bearer user-jwt")
	inHdr.Set(HeaderCookie, "ntr_session=sess-42")
	inHdr.Set(HeaderInternalJWT, "internal-signed-jwt")
	inHdr.Set(HeaderSub, "principal:bob")
	ctx := WithIncomingHeaders(context.Background(), inHdr)

	// Even if a caller accidentally passes WithProtoJSON(), NewPeerClient enforces binary proto.
	peer := NewPeerClient(ctx, "ntr.os/apps/business-core", connect.WithProtoJSON())
	client := connect.NewClient[emptypb.Empty, emptypb.Empty](
		peer.HTTPClient,
		peer.BaseURL+"/ntr.test.v1.PingService/Ping",
		peer.ConnectOptions...,
	)

	if _, err := client.CallUnary(context.Background(), connect.NewRequest(&emptypb.Empty{})); err != nil {
		t.Fatalf("CallUnary: %v", err)
	}

	if gotContentType != "application/proto" {
		t.Fatalf("expected binary Connect-RPC protobuf Content-Type 'application/proto', got %q", gotContentType)
	}
	if gotAuth != "Bearer user-jwt" {
		t.Fatalf("Authorization mismatch: %q", gotAuth)
	}
	if gotCookie != "ntr_session=sess-42" {
		t.Fatalf("Cookie mismatch: %q", gotCookie)
	}
	if gotInternalJWT != "internal-signed-jwt" {
		t.Fatalf("X-Ntr-Internal-Jwt mismatch: %q", gotInternalJWT)
	}
	if gotSub != "principal:bob" {
		t.Fatalf("X-Ntr-Sub mismatch: %q", gotSub)
	}
	if gotCaller != "acme.internal/apps/tasks" {
		t.Fatalf("X-Ntr-Caller-System mismatch: %q", gotCaller)
	}
	if gotTarget != "ntr.os/apps/business-core" {
		t.Fatalf("X-Ntr-Target-System mismatch: %q", gotTarget)
	}
}

func TestIdentityInterceptorCapturesHeaders(t *testing.T) {
	interceptor := IdentityInterceptor()
	var capturedSub string
	next := interceptor(func(ctx context.Context, req connect.AnyRequest) (connect.AnyResponse, error) {
		out := ForwardIdentity(ctx, connect.NewRequest(&emptypb.Empty{}))
		capturedSub = out.Header().Get(HeaderSub)
		return connect.NewResponse(&emptypb.Empty{}), nil
	})

	inReq := connect.NewRequest(&emptypb.Empty{})
	inReq.Header().Set(HeaderSub, "principal:carol")
	inReq.Header().Set(HeaderLocale, "fr-CA")
	if _, err := next(context.Background(), inReq); err != nil {
		t.Fatalf("interceptor call: %v", err)
	}
	if capturedSub != "principal:carol" {
		t.Fatalf("expected captured X-Ntr-Sub 'principal:carol', got %q", capturedSub)
	}
}

func TestLocaleFromContextAndPropagation(t *testing.T) {
	if got := LocaleFromContext(context.Background()); got != "en" {
		t.Fatalf("expected default locale 'en', got %q", got)
	}

	inHdr := http.Header{}
	inHdr.Set(HeaderLocale, "fr-CA")
	ctx := WithIncomingHeaders(context.Background(), inHdr)

	if got := LocaleFromContext(ctx); got != "fr-CA" {
		t.Fatalf("expected locale 'fr-CA', got %q", got)
	}

	out := ForwardIdentity(ctx, connect.NewRequest(&emptypb.Empty{}))
	if got := out.Header().Get(HeaderLocale); got != "fr-CA" {
		t.Fatalf("expected X-Ntr-Locale propagated as 'fr-CA', got %q", got)
	}
}
