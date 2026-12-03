package realtime

import (
	"context"
	"encoding/json"
	"sync"
	"time"

	"github.com/coder/websocket"
)

const (
	clientSendBufferSize = 64
	clientWriteTimeout   = 10 * time.Second
	clientPingInterval   = 25 * time.Second
	clientMaxMessageSize = 64 * 1024
)

type MessageHandler func(ctx context.Context, client *Client, envelope Envelope)

type Client struct {
	conn    *websocket.Conn
	userID  uint
	partyID string
	send    chan []byte
	done    chan struct{}
	closeMu sync.Once
}

func NewClient(conn *websocket.Conn, userID uint, partyID string) *Client {
	conn.SetReadLimit(clientMaxMessageSize)

	return &Client{
		conn:    conn,
		userID:  userID,
		partyID: partyID,
		send:    make(chan []byte, clientSendBufferSize),
		done:    make(chan struct{}),
	}
}

func (c *Client) UserID() uint {
	return c.userID
}

func (c *Client) PartyID() string {
	return c.partyID
}

func (c *Client) TrySend(raw []byte) {
	select {
	case <-c.done:
		return
	default:
	}

	select {
	case c.send <- raw:
	default:
		// Slow client: drop connection so it reconnects cleanly with a fresh snapshot.
		c.Close()
	}
}

func (c *Client) SendEnvelope(envelope Envelope) {
	raw, err := json.Marshal(envelope)
	if err != nil {
		return
	}
	c.TrySend(raw)
}

func (c *Client) Close() {
	c.closeMu.Do(func() {
		close(c.done)
		_ = c.conn.Close(websocket.StatusNormalClosure, "")
	})
}

func (c *Client) Run(ctx context.Context, onMessage MessageHandler) {
	runCtx, cancel := context.WithCancel(ctx)
	defer cancel()
	defer c.Close()

	go c.writePump(runCtx, cancel)
	c.readPump(runCtx, onMessage)
}

func (c *Client) readPump(ctx context.Context, onMessage MessageHandler) {
	for {
		msgType, data, err := c.conn.Read(ctx)
		if err != nil {
			return
		}
		if msgType != websocket.MessageText {
			continue
		}

		var envelope Envelope
		if err := json.Unmarshal(data, &envelope); err != nil {
			if errEnv, envErr := NewEnvelope(EventError, map[string]string{
				"code":    "INVALID_MESSAGE",
				"message": "mensagem websocket invalida",
			}, ""); envErr == nil {
				c.SendEnvelope(errEnv)
			}
			continue
		}

		if envelope.Type == EventPing {
			if pong, envErr := NewEnvelope(EventPong, nil, envelope.RequestID); envErr == nil {
				c.SendEnvelope(pong)
			}
			continue
		}

		if onMessage != nil {
			onMessage(ctx, c, envelope)
		}
	}
}

func (c *Client) writePump(ctx context.Context, cancel context.CancelFunc) {
	ticker := time.NewTicker(clientPingInterval)
	defer ticker.Stop()
	defer cancel()

	for {
		select {
		case <-ctx.Done():
			return
		case <-c.done:
			return
		case raw := <-c.send:
			writeCtx, writeCancel := context.WithTimeout(ctx, clientWriteTimeout)
			err := c.conn.Write(writeCtx, websocket.MessageText, raw)
			writeCancel()
			if err != nil {
				return
			}
		case <-ticker.C:
			pingCtx, pingCancel := context.WithTimeout(ctx, clientWriteTimeout)
			err := c.conn.Ping(pingCtx)
			pingCancel()
			if err != nil {
				return
			}
		}
	}
}
