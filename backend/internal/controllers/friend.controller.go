package controllers

import (
	dtos "fitcha/internal/dtos/friend"
	paginationDtos "fitcha/internal/dtos/pagination"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"net/http"

	"github.com/gin-gonic/gin"
)

type FriendController struct {
	service *services.FriendService
}

func NewFriendController(service *services.FriendService) *FriendController {
	return &FriendController{service: service}
}

func friendErrorResponse(err error) (int, gin.H) {
	if friendErr, ok := services.AsFriendError(err); ok {
		status := http.StatusBadRequest
		switch friendErr.Code {
		case services.FriendErrorUserNotFound, services.FriendErrorMachineNotFound:
			status = http.StatusNotFound
		case services.FriendErrorNotFriends:
			status = http.StatusForbidden
		}

		return status, gin.H{
			"error": friendErr.Message,
			"code":  friendErr.Code,
		}
	}

	return http.StatusBadRequest, gin.H{"error": err.Error()}
}

func (c *FriendController) List(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	page, limit, err := getPagination(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	rows, total, err := c.service.ListFriends(userID, ctx.Query("q"), page, limit)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, paginationDtos.NewPageResponse(
		dtos.FromFriendListRows(rows),
		page,
		limit,
		total,
	))
}

func (c *FriendController) Count(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	count, err := c.service.CountFriends(userID)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FriendCountResponseType{Count: count})
}

func (c *FriendController) GetMyQR(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	result, err := c.service.GetMyQRCode(userID)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FriendQRResponseType{
		Code:    result.Code,
		Payload: result.Payload,
		UserID:  result.User.ID,
		Name:    result.User.Name,
		Avatar:  result.User.Avatar,
	})
}

func (c *FriendController) PreviewQR(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.PreviewFriendQRInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	result, err := c.service.PreviewQRCode(userID, input.Code)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FriendQRPreviewResponseType{
		UserID:        result.User.ID,
		Name:          result.User.Name,
		Avatar:        result.User.Avatar,
		AlreadyFriend: result.AlreadyFriend,
		IsSelf:        result.IsSelf,
	})
}

func (c *FriendController) Add(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.AddFriendInput
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	friend, err := c.service.AddFriendByCode(userID, input.Code)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.FriendResponseType{
		ID:            friend.UserID,
		Name:          friend.Name,
		Avatar:        friend.Avatar,
		FriendsSince:  friend.FriendsSince,
		LastWorkoutAt: friend.LastWorkoutAt,
	})
}

func (c *FriendController) Remove(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	friendID, err := getUintParam(ctx, "friendId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	if err := c.service.RemoveFriend(userID, friendID); err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.Status(http.StatusNoContent)
}

func (c *FriendController) GetFriendSummary(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	friendID, err := getUintParam(ctx, "friendId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	summary, err := c.service.GetFriendSummary(userID, friendID)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FriendSummaryResponseType{
		Friend: dtos.FriendProfileInfoType{
			ID:           summary.Friend.ID,
			Name:         summary.Friend.Name,
			Avatar:       summary.Friend.Avatar,
			FriendsSince: summary.FriendsSince,
		},
		WorkoutDates:  summary.WorkoutDates,
		TotalSessions: summary.TotalSessions,
		TotalWorkouts: summary.TotalWorkouts,
		TopMachines:   dtos.FromFriendMachineHighlights(summary.TopMachines),
	})
}

func (c *FriendController) GetMachineLeaderboard(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	result, err := c.service.GetMachineLeaderboard(userID, ctx.Param("machineId"))
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, dtos.MachineLeaderboardResponseType{
		CatalogMachineID: result.CatalogMachineID,
		Entries:          dtos.FromMachineLeaderboardRows(result.Entries, userID),
	})
}

func (c *FriendController) GetBatchLeaderboards(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	catalogMachineIDs := getStringListQuery(ctx, "catalogMachineIds")
	grouped, err := c.service.GetBatchLeaderboards(userID, catalogMachineIDs)
	if err != nil {
		status, payload := friendErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	byCatalogMachine := make(map[string][]dtos.MachineLeaderboardEntryResponseType, len(grouped))
	for catalogID, rows := range grouped {
		byCatalogMachine[catalogID] = dtos.FromMachineLeaderboardRows(rows, userID)
	}

	ctx.JSON(http.StatusOK, dtos.BatchMachineLeaderboardsResponseType{
		ByCatalogMachine: byCatalogMachine,
	})
}
