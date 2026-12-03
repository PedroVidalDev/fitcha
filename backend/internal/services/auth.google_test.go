package services

import (
	"context"
	"fitcha/internal/models"
	"fitcha/pkg/auth"
	"net/url"
	"strings"
	"testing"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type memoryUserRepo struct {
	nextID uint
	users  map[uint]models.User
}

func newMemoryUserRepo() *memoryUserRepo {
	return &memoryUserRepo{
		nextID: 1,
		users:  map[uint]models.User{},
	}
}

func (r *memoryUserRepo) FindByEmail(email string) (models.User, error) {
	lower := strings.ToLower(strings.TrimSpace(email))
	for _, u := range r.users {
		if strings.ToLower(strings.TrimSpace(u.Email)) == lower {
			return u, nil
		}
	}
	return models.User{}, gorm.ErrRecordNotFound
}

func (r *memoryUserRepo) FindByGoogleID(googleID string) (models.User, error) {
	for _, u := range r.users {
		if u.GoogleID != nil && *u.GoogleID == googleID {
			return u, nil
		}
	}
	return models.User{}, gorm.ErrRecordNotFound
}

func (r *memoryUserRepo) FindByID(userID uint) (models.User, error) {
	u, ok := r.users[userID]
	if !ok {
		return models.User{}, gorm.ErrRecordNotFound
	}
	return u, nil
}

func (r *memoryUserRepo) CreateUser(p models.User) (models.User, error) {
	if _, err := r.FindByEmail(p.Email); err == nil {
		return models.User{}, gorm.ErrDuplicatedKey
	}
	p.ID = r.nextID
	r.nextID++
	r.users[p.ID] = p
	return p, nil
}

func (r *memoryUserRepo) VerifyUser(userID uint) (models.User, error) {
	u := r.users[userID]
	u.Verified = true
	r.users[userID] = u
	return u, nil
}

func (r *memoryUserRepo) LinkGoogleAccount(userID uint, googleID string, avatar string, verify bool) (models.User, error) {
	u, ok := r.users[userID]
	if !ok {
		return models.User{}, gorm.ErrRecordNotFound
	}
	gid := googleID
	u.GoogleID = &gid
	if verify {
		u.Verified = true
	}
	if strings.TrimSpace(avatar) != "" {
		u.Avatar = strings.TrimSpace(avatar)
	}
	r.users[userID] = u
	return u, nil
}

func (r *memoryUserRepo) UpdatePassword(userID uint, password string) (models.User, error) {
	u := r.users[userID]
	u.Password = password
	r.users[userID] = u
	return u, nil
}

func (r *memoryUserRepo) UpdateAvatar(userID uint, avatar string) (models.User, error) {
	u := r.users[userID]
	u.Avatar = avatar
	r.users[userID] = u
	return u, nil
}

func (r *memoryUserRepo) AddCredits(userID uint, amount int) (models.User, error) {
	return r.users[userID], nil
}

func (r *memoryUserRepo) ConsumeCredit(userID uint) (models.User, error) {
	return r.users[userID], nil
}

type stubGoogleClient struct {
	profile auth.GoogleProfile
	err     error
}

func (c *stubGoogleClient) IsConfigured() bool { return true }
func (c *stubGoogleClient) BuildAuthURL(state string) (string, error) {
	return "https://accounts.google.com/o/oauth2/v2/auth?state=" + state, nil
}
func (c *stubGoogleClient) ValidateRedirectURI(raw string) string {
	if strings.HasPrefix(raw, "fitcha://") {
		return raw
	}
	return "fitcha://auth/google"
}
func (c *stubGoogleClient) ExchangeCodeForProfile(_ context.Context, _ string) (auth.GoogleProfile, error) {
	return c.profile, c.err
}

func TestGoogleAuthFlowCreateLinkAndPasswordProtection(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret")
	ctx := context.Background()
	repo := newMemoryUserRepo()
	store := auth.NewMemoryGoogleAuthStore()
	googleClient := &stubGoogleClient{
		profile: auth.GoogleProfile{
			Sub:           "google-sub-123",
			Email:         "maria@gmail.com",
			Name:          "Maria Silva",
			Picture:       "https://lh3.googleusercontent.com/avatar.jpg",
			EmailVerified: true,
		},
	}

	svc := NewAuthService(repo, nil, nil, nil)
	svc.ConfigureGoogleAuth(googleClient, store)

	// 1. Start OAuth flow
	authURL, err := svc.StartGoogleAuth(ctx, "fitcha://auth/google")
	if err != nil {
		t.Fatalf("StartGoogleAuth failed: %v", err)
	}
	parsedAuthURL, _ := url.Parse(authURL)
	state := parsedAuthURL.Query().Get("state")
	if state == "" {
		t.Fatal("expected state query param in Google auth URL")
	}

	// 2. Callback creates verified user and redirects with one-time ticket
	redirectURL, err := svc.CompleteGoogleAuthCallback(ctx, "valid-code", state)
	if err != nil {
		t.Fatalf("CompleteGoogleAuthCallback failed: %v", err)
	}
	parsedRedirect, _ := url.Parse(redirectURL)
	ticket := parsedRedirect.Query().Get("ticket")
	if ticket == "" {
		t.Fatalf("expected ticket in redirect URL, got %s", redirectURL)
	}

	// 3. Exchange ticket returns JWT and user without password
	authResp, err := svc.ExchangeGoogleTicket(ctx, ticket)
	if err != nil {
		t.Fatalf("ExchangeGoogleTicket failed: %v", err)
	}
	if authResp.Token == "" || !authResp.User.Verified || authResp.User.HasPassword() {
		t.Fatalf("unexpected google user auth response: verified=%v hasPassword=%v", authResp.User.Verified, authResp.User.HasPassword())
	}

	// 4. Ticket cannot be reused
	if _, err := svc.ExchangeGoogleTicket(ctx, ticket); err == nil {
		t.Fatal("expected ticket reuse to fail")
	}

	// 5. Password login fails with AUTH_GOOGLE_ACCOUNT_ONLY for passwordless user
	_, loginErr := svc.Login("maria@gmail.com", "any-password")
	if authErr, ok := AsAuthError(loginErr); !ok || authErr.Code != AuthErrorGoogleAccountOnly {
		t.Fatalf("expected AUTH_GOOGLE_ACCOUNT_ONLY, got %v", loginErr)
	}

	// 6. Passwordless user can set their first password without currentPassword
	if err := svc.ChangePassword(authResp.User.ID, "", "novaSenha123"); err != nil {
		t.Fatalf("expected setting first password to succeed, got %v", err)
	}
	if _, err := svc.Login("maria@gmail.com", "novaSenha123"); err != nil {
		t.Fatalf("expected login with newly set password to succeed, got %v", err)
	}

	// 7. Existing local user with custom avatar gets linked without overwriting avatar
	hashed, _ := bcrypt.GenerateFromPassword([]byte("secret123"), bcrypt.DefaultCost)
	existing, _ := repo.CreateUser(models.User{
		Name:     "Pedro",
		Email:    "pedro@gmail.com",
		Password: string(hashed),
		Avatar:   "https://fitcha.app/uploads/avatars/custom.jpg",
		Verified: false,
	})
	linked, err := svc.LoginOrRegisterWithGoogleProfile(auth.GoogleProfile{
		Sub:           "google-sub-pedro",
		Email:         "PEDRO@GMAIL.COM",
		Name:          "Pedro Google",
		Picture:       "https://lh3.googleusercontent.com/other.jpg",
		EmailVerified: true,
	})
	if err != nil {
		t.Fatalf("expected linking existing user to succeed, got %v", err)
	}
	if linked.ID != existing.ID {
		t.Fatalf("expected linked user ID %d, got %d", existing.ID, linked.ID)
	}
	if !linked.Verified {
		t.Fatal("expected linked user to become verified")
	}
	if linked.Avatar != "https://fitcha.app/uploads/avatars/custom.jpg" {
		t.Fatalf("expected custom avatar to be preserved, got %s", linked.Avatar)
	}

	// 8. Unverified Google email must be rejected
	_, unverifiedErr := svc.LoginOrRegisterWithGoogleProfile(auth.GoogleProfile{
		Sub:           "google-sub-unverified",
		Email:         "unverified@gmail.com",
		EmailVerified: false,
	})
	if authErr, ok := AsAuthError(unverifiedErr); !ok || authErr.Code != AuthErrorGoogleEmailUnverified {
		t.Fatalf("expected AUTH_GOOGLE_EMAIL_UNVERIFIED, got %v", unverifiedErr)
	}
}
