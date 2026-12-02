package services

import "errors"

const (
	FriendErrorInvalidQRCode   = "FRIEND_INVALID_QR_CODE"
	FriendErrorSelfNotAllowed  = "FRIEND_SELF_NOT_ALLOWED"
	FriendErrorUserNotFound    = "FRIEND_USER_NOT_FOUND"
	FriendErrorNotFriends      = "FRIEND_NOT_FRIENDS"
	FriendErrorMachineNotFound = "FRIEND_MACHINE_NOT_FOUND"
)

type FriendError struct {
	Code    string
	Message string
}

func (e *FriendError) Error() string {
	return e.Message
}

func newFriendError(code, message string) error {
	return &FriendError{
		Code:    code,
		Message: message,
	}
}

func AsFriendError(err error) (*FriendError, bool) {
	var friendErr *FriendError
	if errors.As(err, &friendErr) {
		return friendErr, true
	}

	return nil, false
}
