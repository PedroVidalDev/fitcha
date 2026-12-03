package routes

import (
	"fitcha/internal/controllers"
	"fitcha/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func RegisterPartyRoutes(
	r *gin.Engine,
	partyController *controllers.PartyController,
	partyWSController *controllers.PartyWSController,
) {
	me := r.Group("/me")
	me.Use(middlewares.AuthMiddleware())
	me.POST("/ws-ticket", partyController.IssueWSTicket)

	parties := r.Group("/me/parties")
	parties.Use(middlewares.AuthMiddleware())
	parties.POST("", partyController.Create)
	parties.GET("/active", partyController.GetActive)
	parties.GET("/invites/pending", partyController.ListPendingInvites)
	parties.POST("/invites/:inviteId/decline", partyController.DeclineInvite)
	parties.POST("/join-by-code", partyController.JoinByCode)
	parties.GET("/:partyId", partyController.GetByID)
	parties.PATCH("/:partyId/workout", partyController.UpdateWorkout)
	parties.POST("/:partyId/invites", partyController.InviteFriends)
	parties.POST("/:partyId/join", partyController.Join)
	parties.POST("/:partyId/start", partyController.Start)
	parties.PUT("/:partyId/live-state", partyController.SyncLiveState)
	parties.POST("/:partyId/finish", partyController.Finish)
	parties.POST("/:partyId/leave", partyController.Leave)

	ws := r.Group("/ws")
	ws.GET("/me", partyWSController.ConnectUserEvents)
	ws.GET("/parties/:partyId", partyWSController.ConnectParty)
}
