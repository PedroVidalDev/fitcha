package realtime

import (
	"encoding/json"
	"time"
)

const (
	// Client -> Server events
	EventPing                    = "ping"
	EventWorkoutExerciseSelected = "workout.exercise_selected"
	EventWorkoutSetLogged        = "workout.set_logged"
	EventWorkoutSetUnconfirmed   = "workout.set_unconfirmed"
	EventWorkoutDurationLogged   = "workout.duration_logged"
	EventWorkoutRestTimerUpdated = "workout.rest_timer_updated"
	EventWorkoutSyncState        = "workout.sync_state"

	// Server -> Client events
	EventPong                       = "pong"
	EventAck                        = "ack"
	EventError                      = "error"
	EventPartySnapshot              = "party.snapshot"
	EventPartyMemberJoined          = "party.member_joined"
	EventPartyMemberLeft            = "party.member_left"
	EventPartyMemberPresence        = "party.member_presence"
	EventPartyWorkoutChanged        = "party.workout_changed"
	EventPartyStarted               = "party.started"
	EventPartyMemberProgressUpdated = "party.member_progress_updated"
	EventPartyMemberPR              = "party.member_pr"
	EventPartyMemberFinished        = "party.member_finished"
	EventPartyHostTransferred       = "party.host_transferred"
	EventPartyCompleted             = "party.completed"
	EventPartyInviteReceived        = "party.invite_received"
)

type Envelope struct {
	Type      string          `json:"type"`
	RequestID string          `json:"requestId,omitempty"`
	Timestamp time.Time       `json:"timestamp"`
	Payload   json.RawMessage `json:"payload,omitempty"`
}

func NewEnvelope(eventType string, payload any, requestID string) (Envelope, error) {
	var raw json.RawMessage
	if payload != nil {
		encoded, err := json.Marshal(payload)
		if err != nil {
			return Envelope{}, err
		}
		raw = encoded
	}

	return Envelope{
		Type:      eventType,
		RequestID: requestID,
		Timestamp: time.Now().UTC(),
		Payload:   raw,
	}, nil
}
