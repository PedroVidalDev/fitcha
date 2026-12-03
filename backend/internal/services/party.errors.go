package services

import "errors"

const (
	PartyErrorNotFound       = "PARTY_NOT_FOUND"
	PartyErrorAlreadyActive  = "PARTY_ALREADY_ACTIVE"
	PartyErrorForbidden      = "PARTY_FORBIDDEN"
	PartyErrorFull           = "PARTY_FULL"
	PartyErrorClosed         = "PARTY_CLOSED"
	PartyErrorInvalidState   = "PARTY_INVALID_STATE"
	PartyErrorNotFriends     = "PARTY_NOT_FRIENDS"
	PartyErrorInviteNotFound = "PARTY_INVITE_NOT_FOUND"
	PartyErrorWorkoutEmpty   = "PARTY_WORKOUT_EMPTY"
	PartyErrorWorkoutInvalid = "PARTY_WORKOUT_INVALID"
	PartyErrorInvalidPayload = "PARTY_INVALID_PAYLOAD"
)

type PartyError struct {
	Code    string
	Message string
}

func (e *PartyError) Error() string {
	return e.Message
}

func newPartyError(code, message string) error {
	return &PartyError{
		Code:    code,
		Message: message,
	}
}

func AsPartyError(err error) (*PartyError, bool) {
	var partyErr *PartyError
	if errors.As(err, &partyErr) {
		return partyErr, true
	}

	return nil, false
}
