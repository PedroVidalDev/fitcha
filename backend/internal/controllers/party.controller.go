package controllers

import (
	dtos "fitcha/internal/dtos/party"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"fitcha/pkg/realtime"
	"net/http"

	"github.com/gin-gonic/gin"
)

type PartyController struct {
	service     *services.PartyService
	ticketStore realtime.ITicketStore
}

func NewPartyController(service *services.PartyService, ticketStore realtime.ITicketStore) *PartyController {
	return &PartyController{
		service:     service,
		ticketStore: ticketStore,
	}
}

func partyErrorResponse(err error) (int, gin.H) {
	if partyErr, ok := services.AsPartyError(err); ok {
		status := http.StatusBadRequest
		switch partyErr.Code {
		case services.PartyErrorNotFound, services.PartyErrorInviteNotFound:
			status = http.StatusNotFound
		case services.PartyErrorForbidden, services.PartyErrorNotFriends:
			status = http.StatusForbidden
		case services.PartyErrorAlreadyActive, services.PartyErrorFull, services.PartyErrorClosed, services.PartyErrorInvalidState:
			status = http.StatusConflict
		}

		return status, gin.H{
			"error": partyErr.Message,
			"code":  partyErr.Code,
		}
	}

	return http.StatusBadRequest, gin.H{"error": err.Error()}
}

func (c *PartyController) IssueWSTicket(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	ticket, err := c.ticketStore.Issue(ctx.Request.Context(), userID)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusInternalServerError, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.WSTicketResponseType{
		Ticket:           ticket,
		ExpiresInSeconds: 30,
	})
}

func (c *PartyController) Create(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.CreatePartyInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	snapshot, err := c.service.CreateParty(ctx.Request.Context(), userID, input.WorkoutID, input.MaxMembers)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) GetActive(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	snapshot, err := c.service.GetActiveParty(ctx.Request.Context(), userID)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	if snapshot == nil {
		ctx.JSON(http.StatusOK, gin.H{"party": nil})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"party": dtos.FromPartySnapshotResult(*snapshot)})
}

func (c *PartyController) GetByID(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	snapshot, err := c.service.GetPartySnapshot(ctx.Request.Context(), userID, ctx.Param("partyId"))
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) UpdateWorkout(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.UpdatePartyWorkoutInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	snapshot, err := c.service.UpdatePartyWorkout(ctx.Request.Context(), userID, ctx.Param("partyId"), input.WorkoutID)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) InviteFriends(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.InviteFriendsInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	invites, err := c.service.InviteFriends(ctx.Request.Context(), userID, ctx.Param("partyId"), input.FriendIDs)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusCreated, gin.H{
		"invites": dtos.FromPartyInvites(invites),
	})
}

func (c *PartyController) ListPendingInvites(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	invites, err := c.service.ListPendingInvites(ctx.Request.Context(), userID)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"invites": dtos.FromPartyInvites(invites),
	})
}

func (c *PartyController) DeclineInvite(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	if err := c.service.DeclineInvite(ctx.Request.Context(), userID, ctx.Param("inviteId")); err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.Status(http.StatusNoContent)
}

func (c *PartyController) Join(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	snapshot, err := c.service.JoinParty(ctx.Request.Context(), userID, ctx.Param("partyId"))
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) JoinByCode(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.JoinPartyByCodeInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	snapshot, err := c.service.JoinPartyByCode(ctx.Request.Context(), userID, input.Code)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) Start(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	snapshot, err := c.service.StartParty(ctx.Request.Context(), userID, ctx.Param("partyId"))
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromPartySnapshotResult(snapshot))
}

func (c *PartyController) Finish(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.FinishPartyWorkoutInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	serviceResults := make([]services.FinishPartyExerciseResultInput, 0, len(input.Results))
	for _, item := range input.Results {
		sets := make([]services.CreateWorkoutSetInput, 0, len(item.Sets))
		for _, set := range item.Sets {
			sets = append(sets, services.CreateWorkoutSetInput{
				Weight:          set.Weight,
				Reps:            set.Reps,
				DurationSeconds: set.DurationSeconds,
			})
		}
		serviceResults = append(serviceResults, services.FinishPartyExerciseResultInput{
			ExerciseKey: item.ExerciseKey,
			Sets:        sets,
		})
	}

	result, err := c.service.FinishPartyWorkout(
		ctx.Request.Context(),
		userID,
		ctx.Param("partyId"),
		serviceResults,
		input.DurationSeconds,
	)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	snapshot, err := c.service.GetPartySnapshot(ctx.Request.Context(), userID, result.Party.ID)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FinishPartyWorkoutResponseType{
		SavedEntryCount: result.SavedEntryCount,
		PartyCompleted:  result.PartyCompleted,
		Party:           dtos.FromPartySnapshotResult(snapshot),
	})
}

func (c *PartyController) SyncLiveState(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.SyncPartyLiveStateInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	err = c.service.HandleSyncState(ctx.Request.Context(), ctx.Param("partyId"), userID, services.PartySyncStateInput{
		CurrentExerciseKey:   input.CurrentExerciseKey,
		CurrentExerciseIndex: input.CurrentExerciseIndex,
		RestEndsAt:           input.RestEndsAt,
		ProgressByExercise:   input.ProgressByExercise,
	})
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.Status(http.StatusNoContent)
}

func (c *PartyController) Leave(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	if _, err := c.service.LeaveParty(ctx.Request.Context(), userID, ctx.Param("partyId")); err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.Status(http.StatusNoContent)
}
