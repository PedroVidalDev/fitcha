package controllers

import (
	"errors"
	paginationDtos "fitcha/internal/dtos/pagination"
	dtos "fitcha/internal/dtos/progressAnalysis"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
)

type ProgressAnalysisController struct {
	service *services.ProgressAnalysisService
}

func NewProgressAnalysisController(service *services.ProgressAnalysisService) *ProgressAnalysisController {
	return &ProgressAnalysisController{service: service}
}

func (c *ProgressAnalysisController) GetStatus(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	status, err := c.service.GetStatus(userID)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, toProgressAnalysisStatusResponse(status))
}

func (c *ProgressAnalysisController) Generate(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	var input dtos.GenerateProgressAnalysisRequest
	if err := ctx.ShouldBindJSON(&input); err != nil && !errors.Is(err, io.EOF) {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	result, err := c.service.Generate(ctx.Request.Context(), userID, input.Locale)
	if err != nil {
		statusCode := http.StatusBadRequest
		if errors.Is(err, services.ErrProgressAnalysisNoQuotaOrCredits) {
			statusCode = http.StatusPaymentRequired
		}
		middlewares.AbortWithError(ctx, statusCode, err)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.GenerateProgressAnalysisResponse{
		Analysis:         dtos.FromProgressAnalysisModel(result.Analysis),
		RemainingCredits: result.RemainingCredits,
		Status:           toProgressAnalysisStatusResponse(result.Quota),
	})
}

func (c *ProgressAnalysisController) List(ctx *gin.Context) {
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

	items, total, err := c.service.ListByUserID(userID, page, limit)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, paginationDtos.NewPageResponse(
		dtos.FromProgressAnalysisModels(items),
		page,
		limit,
		total,
	))
}

func (c *ProgressAnalysisController) GetByID(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	analysis, err := c.service.GetByID(userID, ctx.Param("analysisId"))
	if err != nil {
		statusCode := http.StatusBadRequest
		if errors.Is(err, services.ErrProgressAnalysisNotFound) {
			statusCode = http.StatusNotFound
		}
		middlewares.AbortWithError(ctx, statusCode, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromProgressAnalysisModel(analysis))
}

func toProgressAnalysisStatusResponse(status services.ProgressAnalysisQuotaStatus) dtos.ProgressAnalysisStatusResponse {
	var latest *dtos.ProgressAnalysisResponse
	if status.LatestAnalysis != nil {
		mapped := dtos.FromProgressAnalysisModel(*status.LatestAnalysis)
		latest = &mapped
	}

	return dtos.ProgressAnalysisStatusResponse{
		FreeAvailable:          status.FreeAvailable,
		NextFreeAt:             status.NextFreeAt,
		DaysUntilNextFree:      status.DaysUntilNextFree,
		UserCredits:            status.UserCredits,
		CanAnalyze:             status.CanAnalyze,
		RequiresCredit:         status.RequiresCredit,
		LoggedWorkoutDays60d:   status.LoggedWorkoutDays60d,
		MinWorkoutDaysRequired: status.MinWorkoutDaysRequired,
		LatestAnalysis:         latest,
	}
}
