package dtos

import (
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/internal/services"
	"time"
)

type CreatePartyInput struct {
	WorkoutID  uint `json:"workoutId" binding:"required"`
	MaxMembers int  `json:"maxMembers"`
}

type UpdatePartyWorkoutInput struct {
	WorkoutID uint `json:"workoutId" binding:"required"`
}

type InviteFriendsInput struct {
	FriendIDs []uint `json:"friendIds" binding:"required,min=1"`
}

type JoinPartyByCodeInput struct {
	Code string `json:"code" binding:"required"`
}

type FinishPartySetInput struct {
	Weight          float64 `json:"weight"`
	Reps            int     `json:"reps"`
	DurationSeconds int     `json:"durationSeconds"`
}

type FinishPartyExerciseInput struct {
	ExerciseKey string                `json:"exerciseKey" binding:"required"`
	Sets        []FinishPartySetInput `json:"sets" binding:"required,min=1"`
}

type FinishPartyWorkoutInput struct {
	DurationSeconds int                        `json:"durationSeconds"`
	Results         []FinishPartyExerciseInput `json:"results"`
}

type SyncPartyLiveStateInput struct {
	CurrentExerciseKey   string                                            `json:"currentExerciseKey"`
	CurrentExerciseIndex int                                               `json:"currentExerciseIndex"`
	RestEndsAt           *int64                                            `json:"restEndsAt"`
	ProgressByExercise   map[string]repositories.PartyLiveExerciseProgress `json:"progressByExercise"`
}

type WSTicketResponseType struct {
	Ticket           string `json:"ticket"`
	ExpiresInSeconds int    `json:"expiresInSeconds"`
}

type PartyUserSummaryType struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	Avatar string `json:"avatar"`
}

type PartyMemberResponseType struct {
	UserID                 uint                                 `json:"userId"`
	Name                   string                               `json:"name"`
	Avatar                 string                               `json:"avatar"`
	Role                   string                               `json:"role"`
	Status                 string                               `json:"status"`
	Online                 bool                                 `json:"online"`
	SummaryVolume          float64                              `json:"summaryVolume"`
	SummarySets            int                                  `json:"summarySets"`
	SummaryDurationSeconds int                                  `json:"summaryDurationSeconds"`
	JoinedAt               time.Time                            `json:"joinedAt"`
	FinishedAt             *time.Time                           `json:"finishedAt,omitempty"`
	LiveState              *repositories.PartyLiveMemberState   `json:"liveState,omitempty"`
}

type PartyHistorySetResponseType struct {
	Weight          float64 `json:"weight"`
	Reps            int     `json:"reps"`
	DurationSeconds int     `json:"durationSeconds"`
}

type PartyExerciseHistoryResponseType struct {
	UserMachineID string                        `json:"userMachineId,omitempty"`
	LastWeight    *float64                      `json:"lastWeight,omitempty"`
	LastSets      []PartyHistorySetResponseType `json:"lastSets,omitempty"`
	RecordSets    []PartyHistorySetResponseType `json:"recordSets,omitempty"`
}

type PartySnapshotResponseType struct {
	ID                  string                                      `json:"id"`
	Code                string                                      `json:"code"`
	DeepLink            string                                      `json:"deepLink"`
	HostUserID          uint                                        `json:"hostUserId"`
	HostWorkoutID       *uint                                       `json:"hostWorkoutId,omitempty"`
	WorkoutTitle        string                                      `json:"workoutTitle"`
	Status              string                                      `json:"status"`
	MaxMembers          int                                         `json:"maxMembers"`
	StartedAt           *time.Time                                  `json:"startedAt,omitempty"`
	EndedAt             *time.Time                                  `json:"endedAt,omitempty"`
	ExpiresAt           time.Time                                   `json:"expiresAt"`
	Exercises           []models.PartyExerciseSnapshot              `json:"exercises"`
	Members             []PartyMemberResponseType                   `json:"members"`
	MyHistoryByExercise map[string]PartyExerciseHistoryResponseType `json:"myHistoryByExercise"`
}

type PartyInviteResponseType struct {
	ID            string               `json:"id"`
	PartyID       string               `json:"partyId"`
	PartyCode     string               `json:"partyCode"`
	PartyStatus   string               `json:"partyStatus"`
	WorkoutTitle  string               `json:"workoutTitle"`
	ExerciseCount int                  `json:"exerciseCount"`
	MemberCount   int                  `json:"memberCount"`
	MaxMembers    int                  `json:"maxMembers"`
	Status        string               `json:"status"`
	Inviter       PartyUserSummaryType `json:"inviter"`
	ExpiresAt     time.Time            `json:"expiresAt"`
	CreatedAt     time.Time            `json:"createdAt"`
}

type FinishPartyWorkoutResponseType struct {
	SavedEntryCount int                       `json:"savedEntryCount"`
	PartyCompleted  bool                      `json:"partyCompleted"`
	Party           PartySnapshotResponseType `json:"party"`
}

func FromPartySnapshotResult(snapshot services.PartySnapshotResult) PartySnapshotResponseType {
	party := snapshot.Party

	exercises := make([]models.PartyExerciseSnapshot, len(party.ExercisesSnapshot))
	copy(exercises, party.ExercisesSnapshot)

	members := make([]PartyMemberResponseType, 0, len(party.Members))
	for _, member := range party.Members {
		if member.Status == models.PartyMemberStatusLeft {
			continue
		}

		var liveStatePtr *repositories.PartyLiveMemberState
		online := false
		if state, ok := snapshot.LiveStates[member.UserID]; ok {
			copyState := state
			liveStatePtr = &copyState
			online = state.Online
		}

		members = append(members, PartyMemberResponseType{
			UserID:                 member.UserID,
			Name:                   member.User.Name,
			Avatar:                 member.User.Avatar,
			Role:                   member.Role,
			Status:                 member.Status,
			Online:                 online,
			SummaryVolume:          member.SummaryVolume,
			SummarySets:            member.SummarySets,
			SummaryDurationSeconds: member.SummaryDurationSeconds,
			JoinedAt:               member.JoinedAt,
			FinishedAt:             member.FinishedAt,
			LiveState:              liveStatePtr,
		})
	}

	myHistory := make(map[string]PartyExerciseHistoryResponseType, len(snapshot.MyHistoryByExercise))
	for key, item := range snapshot.MyHistoryByExercise {
		myHistory[key] = PartyExerciseHistoryResponseType{
			UserMachineID: item.UserMachineID,
			LastWeight:    item.LastWeight,
			LastSets:      fromHistorySets(item.LastSets),
			RecordSets:    fromHistorySets(item.RecordSets),
		}
	}

	return PartySnapshotResponseType{
		ID:                  party.ID,
		Code:                party.Code,
		DeepLink:            "fitcha://party?code=" + party.Code,
		HostUserID:          party.HostUserID,
		HostWorkoutID:       party.HostWorkoutID,
		WorkoutTitle:        party.WorkoutTitle,
		Status:              party.Status,
		MaxMembers:          party.MaxMembers,
		StartedAt:           party.StartedAt,
		EndedAt:             party.EndedAt,
		ExpiresAt:           party.ExpiresAt,
		Exercises:           exercises,
		Members:             members,
		MyHistoryByExercise: myHistory,
	}
}

func FromPartyInvites(invites []models.WorkoutPartyInvite) []PartyInviteResponseType {
	result := make([]PartyInviteResponseType, 0, len(invites))
	for _, invite := range invites {
		memberCount := 0
		for _, member := range invite.Party.Members {
			if member.Status == models.PartyMemberStatusJoined || member.Status == models.PartyMemberStatusTraining {
				memberCount++
			}
		}

		result = append(result, PartyInviteResponseType{
			ID:            invite.ID,
			PartyID:       invite.PartyID,
			PartyCode:     invite.Party.Code,
			PartyStatus:   invite.Party.Status,
			WorkoutTitle:  invite.Party.WorkoutTitle,
			ExerciseCount: len(invite.Party.ExercisesSnapshot),
			MemberCount:   memberCount,
			MaxMembers:    invite.Party.MaxMembers,
			Status:        invite.Status,
			Inviter: PartyUserSummaryType{
				ID:     invite.InviterUser.ID,
				Name:   invite.InviterUser.Name,
				Avatar: invite.InviterUser.Avatar,
			},
			ExpiresAt: invite.ExpiresAt,
			CreatedAt: invite.CreatedAt,
		})
	}
	return result
}

func fromHistorySets(sets []models.HistorySet) []PartyHistorySetResponseType {
	if len(sets) == 0 {
		return nil
	}

	out := make([]PartyHistorySetResponseType, 0, len(sets))
	for _, set := range sets {
		out = append(out, PartyHistorySetResponseType{
			Weight:          set.Weight,
			Reps:            set.Reps,
			DurationSeconds: set.DurationSeconds,
		})
	}
	return out
}
