package routes

import (
	"fitcha/internal/controllers"
	"fitcha/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func RegisterWorkoutFolderRoutes(
	r *gin.Engine,
	folderController *controllers.WorkoutFolderController,
) {
	folders := r.Group("/me/workout-folders")
	folders.Use(middlewares.AuthMiddleware())
	folders.GET("", folderController.List)
	folders.POST("", folderController.Create)
	folders.PATCH("/:folderId", folderController.Update)
	folders.DELETE("/:folderId", folderController.Delete)
}
