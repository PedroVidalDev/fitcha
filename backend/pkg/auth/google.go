package auth

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	googleAuthEndpoint      = "https://accounts.google.com/o/oauth2/v2/auth"
	googleTokenEndpoint     = "https://oauth2.googleapis.com/token"
	googleTokenInfoEndpoint = "https://oauth2.googleapis.com/tokeninfo"
	googleStateTTL          = 10 * time.Minute
	googleTicketTTL         = 60 * time.Second
	defaultMobileRedirect   = "fitcha://auth/google"
)

var (
	ErrGoogleNotConfigured = errors.New("login com Google nao configurado no servidor")
	ErrGoogleInvalidState  = errors.New("sessao de autenticacao Google invalida ou expirada")
	ErrGoogleInvalidTicket = errors.New("ticket de autenticacao Google invalido ou expirado")
)

type GoogleProfile struct {
	Sub           string
	Email         string
	Name          string
	Picture       string
	EmailVerified bool
}

type IGoogleOAuthClient interface {
	IsConfigured() bool
	BuildAuthURL(state string) (string, error)
	ValidateRedirectURI(raw string) string
	ExchangeCodeForProfile(ctx context.Context, code string) (GoogleProfile, error)
}

type IGoogleAuthStore interface {
	SaveState(ctx context.Context, state string, redirectURI string) error
	ConsumeState(ctx context.Context, state string) (string, error)
	SaveTicket(ctx context.Context, ticket string, userID uint) error
	ConsumeTicket(ctx context.Context, ticket string) (uint, error)
}

type GoogleOAuthConfig struct {
	ClientID       string
	ClientSecret   string
	RedirectURI    string
	WebRedirectURL string
	AllowedOrigins []string
}

func LoadGoogleOAuthConfigFromEnv() GoogleOAuthConfig {
	redirectURI := strings.TrimSpace(os.Getenv("GOOGLE_REDIRECT_URI"))
	if redirectURI == "" {
		baseURL := strings.TrimSpace(os.Getenv("API_BASE_URL"))
		if baseURL == "" {
			port := strings.TrimSpace(os.Getenv("PORT"))
			if port == "" {
				port = "8080"
			}
			baseURL = "http://localhost:" + port
		}
		redirectURI = strings.TrimRight(baseURL, "/") + "/auth/google/callback"
	}

	var allowedOrigins []string
	for _, origin := range strings.Split(os.Getenv("CORS_ALLOWED_ORIGINS"), ",") {
		if trimmed := strings.TrimSpace(origin); trimmed != "" && trimmed != "*" {
			allowedOrigins = append(allowedOrigins, strings.TrimRight(trimmed, "/"))
		}
	}

	return GoogleOAuthConfig{
		ClientID:       strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		ClientSecret:   strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		RedirectURI:    redirectURI,
		WebRedirectURL: strings.TrimSpace(os.Getenv("GOOGLE_WEB_REDIRECT_URL")),
		AllowedOrigins: allowedOrigins,
	}
}

type GoogleOAuthClient struct {
	cfg        GoogleOAuthConfig
	httpClient *http.Client
}

func NewGoogleOAuthClient(cfg GoogleOAuthConfig) IGoogleOAuthClient {
	return &GoogleOAuthClient{
		cfg: cfg,
		httpClient: &http.Client{
			Timeout: 12 * time.Second,
		},
	}
}

func (c *GoogleOAuthClient) IsConfigured() bool {
	return c.cfg.ClientID != "" && c.cfg.ClientSecret != ""
}

func (c *GoogleOAuthClient) BuildAuthURL(state string) (string, error) {
	if !c.IsConfigured() {
		return "", ErrGoogleNotConfigured
	}

	query := url.Values{}
	query.Set("client_id", c.cfg.ClientID)
	query.Set("redirect_uri", c.cfg.RedirectURI)
	query.Set("response_type", "code")
	query.Set("scope", "openid email profile")
	query.Set("state", state)
	query.Set("prompt", "select_account")

	return googleAuthEndpoint + "?" + query.Encode(), nil
}

func (c *GoogleOAuthClient) ValidateRedirectURI(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return defaultMobileRedirect
	}

	parsed, err := url.Parse(trimmed)
	if err != nil || parsed.Scheme == "" {
		return defaultMobileRedirect
	}

	scheme := strings.ToLower(parsed.Scheme)
	if scheme == "fitcha" || scheme == "exp" {
		return trimmed
	}

	if scheme == "http" || scheme == "https" {
		host := strings.ToLower(parsed.Hostname())
		if host == "localhost" || host == "127.0.0.1" {
			return trimmed
		}

		origin := scheme + "://" + strings.ToLower(parsed.Host)
		if c.cfg.WebRedirectURL != "" {
			if webParsed, webErr := url.Parse(c.cfg.WebRedirectURL); webErr == nil {
				webOrigin := strings.ToLower(webParsed.Scheme) + "://" + strings.ToLower(webParsed.Host)
				if origin == webOrigin {
					return trimmed
				}
			}
		}

		for _, allowed := range c.cfg.AllowedOrigins {
			if strings.EqualFold(origin, allowed) {
				return trimmed
			}
		}
	}

	if c.cfg.WebRedirectURL != "" {
		return c.cfg.WebRedirectURL
	}
	return defaultMobileRedirect
}

func (c *GoogleOAuthClient) ExchangeCodeForProfile(ctx context.Context, code string) (GoogleProfile, error) {
	if !c.IsConfigured() {
		return GoogleProfile{}, ErrGoogleNotConfigured
	}

	form := url.Values{}
	form.Set("code", strings.TrimSpace(code))
	form.Set("client_id", c.cfg.ClientID)
	form.Set("client_secret", c.cfg.ClientSecret)
	form.Set("redirect_uri", c.cfg.RedirectURI)
	form.Set("grant_type", "authorization_code")

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, googleTokenEndpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return GoogleProfile{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return GoogleProfile{}, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return GoogleProfile{}, err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return GoogleProfile{}, fmt.Errorf("falha ao trocar codigo OAuth com o Google (status %d)", resp.StatusCode)
	}

	var tokenPayload struct {
		IDToken string `json:"id_token"`
	}
	if err := json.Unmarshal(body, &tokenPayload); err != nil || strings.TrimSpace(tokenPayload.IDToken) == "" {
		return GoogleProfile{}, errors.New("resposta invalida do Google OAuth")
	}

	return c.verifyIDToken(ctx, tokenPayload.IDToken)
}

func (c *GoogleOAuthClient) verifyIDToken(ctx context.Context, idToken string) (GoogleProfile, error) {
	infoURL := googleTokenInfoEndpoint + "?id_token=" + url.QueryEscape(idToken)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, infoURL, nil)
	if err != nil {
		return GoogleProfile{}, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return GoogleProfile{}, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return GoogleProfile{}, err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return GoogleProfile{}, errors.New("token Google invalido ou expirado")
	}

	var info struct {
		Aud           string `json:"aud"`
		Iss           string `json:"iss"`
		Sub           string `json:"sub"`
		Email         string `json:"email"`
		EmailVerified any    `json:"email_verified"`
		Name          string `json:"name"`
		Picture       string `json:"picture"`
		Exp           string `json:"exp"`
	}
	if err := json.Unmarshal(body, &info); err != nil {
		return GoogleProfile{}, errors.New("falha ao ler dados da conta Google")
	}

	if info.Aud != c.cfg.ClientID {
		return GoogleProfile{}, errors.New("token Google nao corresponde a este aplicativo")
	}

	if info.Iss != "https://accounts.google.com" && info.Iss != "accounts.google.com" {
		return GoogleProfile{}, errors.New("emissor do token Google invalido")
	}

	if expSec, err := strconv.ParseInt(info.Exp, 10, 64); err == nil && expSec < time.Now().Unix() {
		return GoogleProfile{}, errors.New("token Google expirado")
	}

	emailVerified := false
	switch v := info.EmailVerified.(type) {
	case bool:
		emailVerified = v
	case string:
		emailVerified = strings.EqualFold(strings.TrimSpace(v), "true")
	}

	return GoogleProfile{
		Sub:           strings.TrimSpace(info.Sub),
		Email:         strings.ToLower(strings.TrimSpace(info.Email)),
		Name:          strings.TrimSpace(info.Name),
		Picture:       strings.TrimSpace(info.Picture),
		EmailVerified: emailVerified,
	}, nil
}

func GenerateRandomHex(numBytes int) (string, error) {
	buf := make([]byte, numBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

// RedisGoogleAuthStore persists short-lived OAuth state and one-time auth tickets in Redis.
type RedisGoogleAuthStore struct {
	client *redis.Client
}

func NewRedisGoogleAuthStore(client *redis.Client) IGoogleAuthStore {
	return &RedisGoogleAuthStore{client: client}
}

func (s *RedisGoogleAuthStore) SaveState(ctx context.Context, state string, redirectURI string) error {
	return s.client.Set(ctx, "google:oauth:state:"+state, redirectURI, googleStateTTL).Err()
}

func (s *RedisGoogleAuthStore) ConsumeState(ctx context.Context, state string) (string, error) {
	trimmed := strings.TrimSpace(state)
	if trimmed == "" {
		return "", ErrGoogleInvalidState
	}

	val, err := s.client.GetDel(ctx, "google:oauth:state:"+trimmed).Result()
	if err != nil {
		return "", ErrGoogleInvalidState
	}
	return val, nil
}

func (s *RedisGoogleAuthStore) SaveTicket(ctx context.Context, ticket string, userID uint) error {
	return s.client.Set(ctx, "google:oauth:ticket:"+ticket, strconv.FormatUint(uint64(userID), 10), googleTicketTTL).Err()
}

func (s *RedisGoogleAuthStore) ConsumeTicket(ctx context.Context, ticket string) (uint, error) {
	trimmed := strings.TrimSpace(ticket)
	if trimmed == "" {
		return 0, ErrGoogleInvalidTicket
	}

	val, err := s.client.GetDel(ctx, "google:oauth:ticket:"+trimmed).Result()
	if err != nil {
		return 0, ErrGoogleInvalidTicket
	}
	parsed, err := strconv.ParseUint(val, 10, 64)
	if err != nil || parsed == 0 {
		return 0, ErrGoogleInvalidTicket
	}
	return uint(parsed), nil
}

// MemoryGoogleAuthStore is a thread-safe in-memory fallback for tests and local dev without Redis.
type memoryStringEntry struct {
	value     string
	expiresAt time.Time
}

type memoryUintEntry struct {
	value     uint
	expiresAt time.Time
}

type MemoryGoogleAuthStore struct {
	mu      sync.Mutex
	states  map[string]memoryStringEntry
	tickets map[string]memoryUintEntry
}

func NewMemoryGoogleAuthStore() IGoogleAuthStore {
	return &MemoryGoogleAuthStore{
		states:  map[string]memoryStringEntry{},
		tickets: map[string]memoryUintEntry{},
	}
}

func (s *MemoryGoogleAuthStore) SaveState(_ context.Context, state string, redirectURI string) error {
	now := time.Now().UTC()
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, v := range s.states {
		if v.expiresAt.Before(now) {
			delete(s.states, k)
		}
	}
	s.states[state] = memoryStringEntry{value: redirectURI, expiresAt: now.Add(googleStateTTL)}
	return nil
}

func (s *MemoryGoogleAuthStore) ConsumeState(_ context.Context, state string) (string, error) {
	trimmed := strings.TrimSpace(state)
	if trimmed == "" {
		return "", ErrGoogleInvalidState
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.states[trimmed]
	if !ok {
		return "", ErrGoogleInvalidState
	}
	delete(s.states, trimmed)
	if entry.expiresAt.Before(time.Now().UTC()) {
		return "", ErrGoogleInvalidState
	}
	return entry.value, nil
}

func (s *MemoryGoogleAuthStore) SaveTicket(_ context.Context, ticket string, userID uint) error {
	now := time.Now().UTC()
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, v := range s.tickets {
		if v.expiresAt.Before(now) {
			delete(s.tickets, k)
		}
	}
	s.tickets[ticket] = memoryUintEntry{value: userID, expiresAt: now.Add(googleTicketTTL)}
	return nil
}

func (s *MemoryGoogleAuthStore) ConsumeTicket(_ context.Context, ticket string) (uint, error) {
	trimmed := strings.TrimSpace(ticket)
	if trimmed == "" {
		return 0, ErrGoogleInvalidTicket
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.tickets[trimmed]
	if !ok {
		return 0, ErrGoogleInvalidTicket
	}
	delete(s.tickets, trimmed)
	if entry.expiresAt.Before(time.Now().UTC()) {
		return 0, ErrGoogleInvalidTicket
	}
	return entry.value, nil
}
