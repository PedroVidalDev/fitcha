package controllers

import (
	"errors"
	dtos "fitcha/internal/dtos/workoutFolder"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"net/http"

	"github.com/gin-gonic/gin"
)

type WorkoutFolderController struct {
	service *services.WorkoutFolderService
}

func NewWorkoutFolderController(service *services.WorkoutFolderService) *WorkoutFolderController {
	return &WorkoutFolderController{service: service}
}

func (c *WorkoutFolderController) List(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	folders, err := c.service.ListByUserID(userID)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromWorkoutFolderModels(folders))
}

func (c *WorkoutFolderController) Create(ctx *gin.Context) {
	var input dtos.CreateWorkoutFolderType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	folder, err := c.service.Create(userID, services.CreateWorkoutFolderInput{
		Name:           input.Name,
		ParentFolderID: input.ParentFolderID,
	})
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.FromWorkoutFolderModel(folder))
}

func (c *WorkoutFolderController) Update(ctx *gin.Context) {
	var input dtos.UpdateWorkoutFolderType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	folderID, err := getUintParam(ctx, "folderId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("pasta invalida"))
		return
	}

	folder, err := c.service.Update(userID, folderID, services.UpdateWorkoutFolderInput{
		Name:              input.Name,
		ParentFolderIDSet: input.ParentFolderID.Set,
		ParentFolderID:    input.ParentFolderID.Value,
	})
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromWorkoutFolderModel(folder))
}

func (c *WorkoutFolderController) Delete(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	folderID, err := getUintParam(ctx, "folderId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("pasta invalida"))
		return
	}

	if err := c.service.Delete(userID, folderID); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.Status(http.StatusNoContent)
}
