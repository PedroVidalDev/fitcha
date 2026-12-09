package routes

import (
	"fitcha/internal/controllers"
	"fitcha/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func RegisterFriendRoutes(r *gin.Engine, controller *controllers.FriendController) {
	friends := r.Group("/me/friends")
	friends.Use(middlewares.AuthMiddleware())
	friends.GET("", controller.List)
	friends.GET("/count", controller.Count)
	friends.GET("/qr", controller.GetMyQR)
	friends.POST("/qr/preview", controller.PreviewQR)
	friends.POST("", controller.Add)
	friends.GET("/leaderboards", controller.GetBatchLeaderboards)
	friends.GET("/:friendId/summary", controller.GetFriendSummary)
	friends.GET("/:friendId/workouts", controller.GetFriendWorkouts)
	friends.POST("/:friendId/workouts/copy", controller.CopyFriendWorkouts)
	friends.DELETE("/:friendId", controller.Remove)

	machines := r.Group("/me/machines")
	machines.Use(middlewares.AuthMiddleware())
	machines.GET("/:machineId/leaderboard", controller.GetMachineLeaderboard)
}
