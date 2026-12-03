package controllers

import (
	"context"
	"encoding/json"
	dtos "fitcha/internal/dtos/party"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"fitcha/pkg/realtime"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/coder/websocket"
	"github.com/gin-gonic/gin"
)

type PartyWSController struct {
	service     *services.PartyService
	hub         *realtime.Hub
	ticketStore realtime.ITicketStore
}

func NewPartyWSController(
	service *services.PartyService,
	hub *realtime.Hub,
	ticketStore realtime.ITicketStore,
) *PartyWSController {
	return &PartyWSController{
		service:     service,
		hub:         hub,
		ticketStore: ticketStore,
	}
}

func wsOriginPatterns() []string {
	raw := strings.TrimSpace(os.Getenv("CORS_ALLOWED_ORIGINS"))
	if raw == "" {
		return []string{"*"}
	}

	parts := strings.Split(raw, ",")
	patterns := make([]string, 0, len(parts))
	for _, part := range parts {
		trimmed := strings.TrimSpace(part)
		if trimmed == "" {
			continue
		}
		if trimmed == "*" {
			return []string{"*"}
		}
		if parsed, err := url.Parse(trimmed); err == nil && parsed.Host != "" {
			patterns = append(patterns, parsed.Host)
			continue
		}
		trimmed = strings.TrimPrefix(trimmed, "https://")
		trimmed = strings.TrimPrefix(trimmed, "http://")
		trimmed = strings.TrimRight(trimmed, "/")
		if trimmed != "" {
			patterns = append(patterns, trimmed)
		}
	}

	if len(patterns) == 0 {
		return []string{"*"}
	}
	return patterns
}

func (c *PartyWSController) ConnectParty(ctx *gin.Context) {
	ticket := strings.TrimSpace(ctx.Query("ticket"))
	userID, err := c.ticketStore.Consume(ctx.Request.Context(), ticket)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	partyID := strings.TrimSpace(ctx.Param("partyId"))
	snapshot, err := c.service.GetPartySnapshot(ctx.Request.Context(), userID, partyID)
	if err != nil {
		status, payload := partyErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	conn, err := websocket.Accept(ctx.Writer, ctx.Request, &websocket.AcceptOptions{
		OriginPatterns: wsOriginPatterns(),
	})
	if err != nil {
		return
	}

	client := realtime.NewClient(conn, userID, partyID)
	becameOnline := c.hub.RegisterPartyClient(client)
	defer func() {
		becameOffline := c.hub.UnregisterPartyClient(client)
		if becameOffline {
			c.service.HandlePresenceChange(context.Background(), partyID, userID, false)
		}
	}()

	if becameOnline {
		c.service.HandlePresenceChange(ctx.Request.Context(), partyID, userID, true)
	}

	// Reload snapshot so the connecting user receives fresh online presence immediately.
	if freshSnapshot, snapErr := c.service.GetPartySnapshot(ctx.Request.Context(), userID, partyID); snapErr == nil {
		snapshot = freshSnapshot
	}

	if snapEnv, envErr := realtime.NewEnvelope(
		realtime.EventPartySnapshot,
		dtos.FromPartySnapshotResult(snapshot),
		"",
	); envErr == nil {
		client.SendEnvelope(snapEnv)
	}

	client.Run(ctx.Request.Context(), c.handlePartyMessage)
}

func (c *PartyWSController) ConnectUserEvents(ctx *gin.Context) {
	ticket := strings.TrimSpace(ctx.Query("ticket"))
	userID, err := c.ticketStore.Consume(ctx.Request.Context(), ticket)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	conn, err := websocket.Accept(ctx.Writer, ctx.Request, &websocket.AcceptOptions{
		OriginPatterns: wsOriginPatterns(),
	})
	if err != nil {
		return
	}

	client := realtime.NewClient(conn, userID, "")
	c.hub.RegisterUserClient(client)
	defer c.hub.UnregisterUserClient(client)

	client.Run(ctx.Request.Context(), nil)
}

func (c *PartyWSController) handlePartyMessage(ctx context.Context, client *realtime.Client, envelope realtime.Envelope) {
	var handleErr error

	switch envelope.Type {
	case realtime.EventWorkoutExerciseSelected:
		var input services.PartyExerciseSelectedInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleExerciseSelected(ctx, client.PartyID(), client.UserID(), input)
		}

	case realtime.EventWorkoutSetLogged:
		var input services.PartyLogSetInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleSetLogged(ctx, client.PartyID(), client.UserID(), input)
		}

	case realtime.EventWorkoutSetUnconfirmed:
		var input services.PartyUnconfirmSetInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleSetUnconfirmed(ctx, client.PartyID(), client.UserID(), input)
		}

	case realtime.EventWorkoutDurationLogged:
		var input services.PartyDurationInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleDurationLogged(ctx, client.PartyID(), client.UserID(), input)
		}

	case realtime.EventWorkoutRestTimerUpdated:
		var input services.PartyRestTimerInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleRestTimerUpdated(ctx, client.PartyID(), client.UserID(), input)
		}

	case realtime.EventWorkoutSyncState:
		var input services.PartySyncStateInput
		if err := json.Unmarshal(envelope.Payload, &input); err != nil {
			handleErr = err
		} else {
			handleErr = c.service.HandleSyncState(ctx, client.PartyID(), client.UserID(), input)
		}

	default:
		if errEnv, err := realtime.NewEnvelope(realtime.EventError, map[string]string{
			"code":    "UNKNOWN_EVENT",
			"message": "evento websocket desconhecido",
		}, envelope.RequestID); err == nil {
			client.SendEnvelope(errEnv)
		}
		return
	}

	if handleErr != nil {
		code := "PARTY_EVENT_ERROR"
		if partyErr, ok := services.AsPartyError(handleErr); ok {
			code = partyErr.Code
		}
		if errEnv, err := realtime.NewEnvelope(realtime.EventError, map[string]string{
			"code":    code,
			"message": handleErr.Error(),
		}, envelope.RequestID); err == nil {
			client.SendEnvelope(errEnv)
		}
		return
	}

	if envelope.RequestID != "" {
		if ackEnv, err := realtime.NewEnvelope(realtime.EventAck, map[string]string{
			"eventType": envelope.Type,
		}, envelope.RequestID); err == nil {
			client.SendEnvelope(ackEnv)
		}
	}
}
