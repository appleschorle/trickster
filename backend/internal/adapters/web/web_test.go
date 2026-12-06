package web

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestSecurityHeadersAreSet(t *testing.T) {
	handler := WithSecurityHeaders(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	for _, name := range []string{"Content-Security-Policy", "Strict-Transport-Security", "X-Frame-Options", "Referrer-Policy"} {
		if rec.Header().Get(name) == "" {
			t.Errorf("missing %s", name)
		}
	}
}

func TestRejectsWrites(t *testing.T) {
	rec := httptest.NewRecorder()
	Handler().ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/", nil))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("POST / = %d, want 405", rec.Code)
	}
}

func TestServesOnlyFiles(t *testing.T) {
	files := fstest.MapFS{"index.html": {Data: []byte("x")}, "assets/app.js": {Data: []byte("y")}}
	for name, want := range map[string]bool{"index.html": true, "assets/app.js": true, "assets": false, "missing.js": false} {
		if got := isFile(files, name); got != want {
			t.Errorf("isFile(%q) = %v, want %v", name, got, want)
		}
	}
}
