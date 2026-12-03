package services

import "errors"

type AuthErrorCode string

const (
	AuthErrorInvalidCredentials        AuthErrorCode = "AUTH_INVALID_CREDENTIALS"
	AuthErrorEmailAlreadyExists        AuthErrorCode = "AUTH_EMAIL_ALREADY_EXISTS"
	AuthErrorEmailNotVerified          AuthErrorCode = "AUTH_EMAIL_NOT_VERIFIED"
	AuthErrorInvalidVerification       AuthErrorCode = "AUTH_INVALID_VERIFICATION_TOKEN"
	AuthErrorInvalidPasswordResetToken AuthErrorCode = "AUTH_INVALID_PASSWORD_RESET_TOKEN"
	AuthErrorUserNotFound              AuthErrorCode = "AUTH_USER_NOT_FOUND"
	AuthErrorCurrentPasswordInvalid    AuthErrorCode = "AUTH_CURRENT_PASSWORD_INVALID"
	AuthErrorGoogleAccountOnly         AuthErrorCode = "AUTH_GOOGLE_ACCOUNT_ONLY"
	AuthErrorGoogleNotConfigured       AuthErrorCode = "AUTH_GOOGLE_NOT_CONFIGURED"
	AuthErrorGoogleInvalidState        AuthErrorCode = "AUTH_GOOGLE_INVALID_STATE"
	AuthErrorGoogleAuthFailed          AuthErrorCode = "AUTH_GOOGLE_AUTH_FAILED"
	AuthErrorGoogleEmailUnverified     AuthErrorCode = "AUTH_GOOGLE_EMAIL_UNVERIFIED"
	AuthErrorInvalidGoogleTicket       AuthErrorCode = "AUTH_INVALID_GOOGLE_TICKET"
)

type AuthError struct {
	Code    AuthErrorCode
	Message string
}

func (e *AuthError) Error() string {
	return e.Message
}

func newAuthError(code AuthErrorCode, message string) *AuthError {
	return &AuthError{
		Code:    code,
		Message: message,
	}
}

func AsAuthError(err error) (*AuthError, bool) {
	var authErr *AuthError
	if !errors.As(err, &authErr) {
		return nil, false
	}

	return authErr, true
}
