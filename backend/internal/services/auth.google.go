package services

import (
	"context"
	"errors"
	dtos "fitcha/internal/dtos/user"
	"fitcha/internal/models"
	"fitcha/pkg/auth"
	"net/url"
	"strings"

	"gorm.io/gorm"
)

func (s *AuthService) ConfigureGoogleAuth(client auth.IGoogleOAuthClient, store auth.IGoogleAuthStore) {
	s.googleClient = client
	s.googleStore = store
}

func (s *AuthService) StartGoogleAuth(ctx context.Context, requestedRedirectURI string) (string, error) {
	if s.googleClient == nil || !s.googleClient.IsConfigured() || s.googleStore == nil {
		return "", newAuthError(AuthErrorGoogleNotConfigured, "login com Google nao esta configurado")
	}

	targetRedirectURI := s.googleClient.ValidateRedirectURI(requestedRedirectURI)
	state, err := auth.GenerateRandomHex(24)
	if err != nil {
		return "", err
	}

	if err := s.googleStore.SaveState(ctx, state, targetRedirectURI); err != nil {
		return "", err
	}

	authURL, err := s.googleClient.BuildAuthURL(state)
	if err != nil {
		return "", newAuthError(AuthErrorGoogleNotConfigured, "login com Google nao esta configurado")
	}

	return authURL, nil
}

func (s *AuthService) CompleteGoogleAuthCallback(ctx context.Context, code string, state string) (string, error) {
	if s.googleClient == nil || !s.googleClient.IsConfigured() || s.googleStore == nil {
		return "", newAuthError(AuthErrorGoogleNotConfigured, "login com Google nao esta configurado")
	}

	targetRedirectURI, err := s.googleStore.ConsumeState(ctx, state)
	if err != nil {
		return "", newAuthError(AuthErrorGoogleInvalidState, "sessao de login com Google expirada, tente novamente")
	}

	if strings.TrimSpace(code) == "" {
		return appendQueryParam(targetRedirectURI, "error", "cancelled"), nil
	}

	profile, err := s.googleClient.ExchangeCodeForProfile(ctx, code)
	if err != nil {
		return appendQueryParam(targetRedirectURI, "error", "google_auth_failed"), nil
	}

	user, err := s.LoginOrRegisterWithGoogleProfile(profile)
	if err != nil {
		return appendQueryParam(targetRedirectURI, "error", "google_account_error"), nil
	}

	ticket, err := auth.GenerateRandomHex(24)
	if err != nil {
		return "", err
	}
	if err := s.googleStore.SaveTicket(ctx, ticket, user.ID); err != nil {
		return "", err
	}

	return appendQueryParam(targetRedirectURI, "ticket", ticket), nil
}

func (s *AuthService) ResolveGoogleErrorRedirect(ctx context.Context, state string, errCode string) string {
	if s.googleStore == nil {
		return ""
	}
	targetRedirectURI, err := s.googleStore.ConsumeState(ctx, state)
	if err != nil || targetRedirectURI == "" {
		return ""
	}
	if strings.TrimSpace(errCode) == "" {
		errCode = "cancelled"
	}
	return appendQueryParam(targetRedirectURI, "error", errCode)
}

func (s *AuthService) ExchangeGoogleTicket(ctx context.Context, ticket string) (dtos.AuthResponseType, error) {
	if s.googleStore == nil {
		return dtos.AuthResponseType{}, newAuthError(AuthErrorGoogleNotConfigured, "login com Google nao esta configurado")
	}

	userID, err := s.googleStore.ConsumeTicket(ctx, ticket)
	if err != nil {
		return dtos.AuthResponseType{}, newAuthError(AuthErrorInvalidGoogleTicket, "ticket de login com Google invalido ou expirado")
	}

	user, err := s.repo.FindByID(userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return dtos.AuthResponseType{}, newAuthError(AuthErrorUserNotFound, "usuario nao encontrado")
		}
		return dtos.AuthResponseType{}, err
	}

	token, err := auth.GenerateToken(user.ID)
	if err != nil {
		return dtos.AuthResponseType{}, err
	}

	return dtos.AuthResponseType{
		Token: token,
		User:  user,
	}, nil
}

func (s *AuthService) LoginOrRegisterWithGoogleProfile(profile auth.GoogleProfile) (models.User, error) {
	sub := strings.TrimSpace(profile.Sub)
	email := strings.ToLower(strings.TrimSpace(profile.Email))
	if sub == "" || email == "" {
		return models.User{}, newAuthError(AuthErrorGoogleAuthFailed, "dados da conta Google incompletos")
	}
	if !profile.EmailVerified {
		return models.User{}, newAuthError(AuthErrorGoogleEmailUnverified, "seu e-mail Google precisa estar verificado para continuar")
	}

	// 1. Existing user linked by Google sub
	if existingByGoogle, err := s.repo.FindByGoogleID(sub); err == nil {
		if !existingByGoogle.Verified || (strings.TrimSpace(existingByGoogle.Avatar) == "" && strings.TrimSpace(profile.Picture) != "") {
			avatarToSet := ""
			if strings.TrimSpace(existingByGoogle.Avatar) == "" {
				avatarToSet = profile.Picture
			}
			if updated, linkErr := s.repo.LinkGoogleAccount(existingByGoogle.ID, sub, avatarToSet, !existingByGoogle.Verified); linkErr == nil {
				return updated, nil
			}
		}
		return existingByGoogle, nil
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return models.User{}, err
	}

	// 2. Existing user with same verified email -> link Google account safely
	if existingByEmail, err := s.repo.FindByEmail(email); err == nil {
		avatarToSet := ""
		if strings.TrimSpace(existingByEmail.Avatar) == "" {
			avatarToSet = strings.TrimSpace(profile.Picture)
		}
		return s.repo.LinkGoogleAccount(existingByEmail.ID, sub, avatarToSet, !existingByEmail.Verified)
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return models.User{}, err
	}

	// 3. Brand new user -> create already verified with empty local password
	name := strings.TrimSpace(profile.Name)
	if name == "" {
		name = strings.Split(email, "@")[0]
	}

	googleID := sub
	createdUser, err := s.repo.CreateUser(models.User{
		Name:     name,
		Email:    email,
		Password: "",
		GoogleID: &googleID,
		Avatar:   strings.TrimSpace(profile.Picture),
		Verified: true,
	})
	if err != nil {
		return models.User{}, err
	}

	return createdUser, nil
}

func appendQueryParam(rawURL string, key string, value string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		sep := "?"
		if strings.Contains(rawURL, "?") {
			sep = "&"
		}
		return rawURL + sep + url.QueryEscape(key) + "=" + url.QueryEscape(value)
	}

	q := parsed.Query()
	q.Set(key, value)
	parsed.RawQuery = q.Encode()
	return parsed.String()
}
