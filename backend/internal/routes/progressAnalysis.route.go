package routes

import (
	"fitcha/internal/controllers"
	"fitcha/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func RegisterProgressAnalysisRoutes(r *gin.Engine, controller *controllers.ProgressAnalysisController) {
	authenticated := r.Group("/me/progress-analyses")
	authenticated.Use(middlewares.AuthMiddleware())
	authenticated.GET("/status", controller.GetStatus)
	authenticated.GET("", controller.List)
	authenticated.POST("", controller.Generate)
	authenticated.GET("/:analysisId", controller.GetByID)
}
