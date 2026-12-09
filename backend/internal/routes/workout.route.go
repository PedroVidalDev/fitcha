package routes

import (
	"fitcha/internal/controllers"
	"fitcha/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func RegisterWorkoutRoutes(
	r *gin.Engine,
	controller *controllers.WorkoutController,
	folderController *controllers.WorkoutFolderController,
) {
	authenticated := r.Group("/me/workouts")
	authenticated.Use(middlewares.AuthMiddleware())
	authenticated.GET("", controller.List)
	authenticated.POST("", controller.Create)
	authenticated.PATCH("/:workoutId", controller.Update)
	authenticated.DELETE("/:workoutId", controller.Delete)
	authenticated.POST("/:workoutId/machines", controller.AddMachine)
	authenticated.PATCH("/:workoutId/machines/reorder", controller.ReorderMachines)
	authenticated.DELETE("/:workoutId/machines/:machineId", controller.RemoveMachine)

	folders := r.Group("/me/workout-folders")
	folders.Use(middlewares.AuthMiddleware())
	folders.GET("", folderController.List)
	folders.POST("", folderController.Create)
	folders.PATCH("/:folderId", folderController.Update)
	folders.DELETE("/:folderId", folderController.Delete)
}
