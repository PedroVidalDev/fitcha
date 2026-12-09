package controllers

import (
	"errors"
	machineDtos "fitcha/internal/dtos/machine"
	dtos "fitcha/internal/dtos/workout"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"net/http"

	"github.com/gin-gonic/gin"
)

type WorkoutController struct {
	service *services.WorkoutService
}

func NewWorkoutController(service *services.WorkoutService) *WorkoutController {
	return &WorkoutController{service: service}
}

func (c *WorkoutController) List(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workouts, err := c.service.ListByUserID(userID)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromWorkoutModels(workouts))
}

func (c *WorkoutController) Create(ctx *gin.Context) {
	var input dtos.CreateWorkoutType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workout, err := c.service.Create(userID, services.CreateWorkoutInput{
		Title:       input.Title,
		Description: input.Description,
		FolderID:    input.FolderID,
	})
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.FromWorkoutModel(workout))
}

func (c *WorkoutController) Update(ctx *gin.Context) {
	var input dtos.UpdateWorkoutType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workoutID, err := getUintParam(ctx, "workoutId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("treino invalido"))
		return
	}

	workout, err := c.service.Update(userID, workoutID, services.UpdateWorkoutInput{
		Title:       input.Title,
		Description: input.Description,
		FolderIDSet: input.FolderID.Set,
		FolderID:    input.FolderID.Value,
	})
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromWorkoutModel(workout))
}

func (c *WorkoutController) Delete(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workoutID, err := getUintParam(ctx, "workoutId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("treino invalido"))
		return
	}

	if err := c.service.Delete(userID, workoutID); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.Status(http.StatusNoContent)
}

func (c *WorkoutController) AddMachine(ctx *gin.Context) {
	var input dtos.AddWorkoutMachineType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workoutID, err := getUintParam(ctx, "workoutId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("treino invalido"))
		return
	}

	workout, machine, err := c.service.AddMachine(userID, workoutID, services.CreateWorkoutMachineInput{
		UserMachineID:    input.UserMachineID,
		CatalogMachineID: input.CatalogMachineID,
		Name:             input.Name,
		Description:      input.Description,
		Photo:            input.Photo,
		CategoryKey:      input.CategoryKey,
		TrackingType:     input.TrackingType,
		RequiresWeight:   input.RequiresWeight,
	})
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusCreated, dtos.AddWorkoutMachineResponseType{
		Workout: dtos.FromWorkoutModel(workout),
		Machine: machineDtos.FromMachineModel(machine),
	})
}

func (c *WorkoutController) RemoveMachine(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workoutID, err := getUintParam(ctx, "workoutId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("treino invalido"))
		return
	}

	workout, removedMachine, err := c.service.RemoveMachine(userID, workoutID, ctx.Param("machineId"))
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.RemoveWorkoutMachineResponseType{
		Workout:        dtos.FromWorkoutModel(workout),
		RemovedMachine: removedMachine,
	})
}

func (c *WorkoutController) ReorderMachines(ctx *gin.Context) {
	var input dtos.ReorderWorkoutMachinesType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	workoutID, err := getUintParam(ctx, "workoutId")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("treino invalido"))
		return
	}

	workout, err := c.service.ReorderMachines(userID, workoutID, input.MachineIDs)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	ctx.JSON(http.StatusOK, dtos.FromWorkoutModel(workout))
}
