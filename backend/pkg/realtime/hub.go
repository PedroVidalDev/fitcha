package realtime

import (
	"encoding/json"
	"sync"
)

type IHub interface {
	BroadcastParty(partyID string, envelope Envelope)
	SendToPartyUser(partyID string, userID uint, envelope Envelope)
	NotifyUser(userID uint, envelope Envelope)
	IsUserOnlineInParty(partyID string, userID uint) bool
}

type Hub struct {
	mu         sync.RWMutex
	partyRooms map[string]map[*Client]struct{}
	userConns  map[uint]map[*Client]struct{}
}

func NewHub() *Hub {
	return &Hub{
		partyRooms: map[string]map[*Client]struct{}{},
		userConns:  map[uint]map[*Client]struct{}{},
	}
}

// RegisterPartyClient adds a client to a party room and reports whether this is
// the first active connection for that user in the room.
func (h *Hub) RegisterPartyClient(client *Client) bool {
	h.mu.Lock()
	defer h.mu.Unlock()

	room, ok := h.partyRooms[client.partyID]
	if !ok {
		room = map[*Client]struct{}{}
		h.partyRooms[client.partyID] = room
	}

	alreadyOnline := false
	for existing := range room {
		if existing.userID == client.userID {
			alreadyOnline = true
			break
		}
	}

	room[client] = struct{}{}
	return !alreadyOnline
}

// UnregisterPartyClient removes a client from a party room and reports whether
// the user now has zero remaining connections in the room.
func (h *Hub) UnregisterPartyClient(client *Client) bool {
	h.mu.Lock()
	defer h.mu.Unlock()

	room, ok := h.partyRooms[client.partyID]
	if !ok {
		return false
	}

	delete(room, client)

	stillOnline := false
	for existing := range room {
		if existing.userID == client.userID {
			stillOnline = true
			break
		}
	}

	if len(room) == 0 {
		delete(h.partyRooms, client.partyID)
	}

	return !stillOnline
}

func (h *Hub) RegisterUserClient(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	conns, ok := h.userConns[client.userID]
	if !ok {
		conns = map[*Client]struct{}{}
		h.userConns[client.userID] = conns
	}
	conns[client] = struct{}{}
}

func (h *Hub) UnregisterUserClient(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	conns, ok := h.userConns[client.userID]
	if !ok {
		return
	}

	delete(conns, client)
	if len(conns) == 0 {
		delete(h.userConns, client.userID)
	}
}

func (h *Hub) BroadcastParty(partyID string, envelope Envelope) {
	raw, err := json.Marshal(envelope)
	if err != nil {
		return
	}

	h.mu.RLock()
	room := h.partyRooms[partyID]
	clients := make([]*Client, 0, len(room))
	for client := range room {
		clients = append(clients, client)
	}
	h.mu.RUnlock()

	for _, client := range clients {
		client.TrySend(raw)
	}
}

func (h *Hub) SendToPartyUser(partyID string, userID uint, envelope Envelope) {
	raw, err := json.Marshal(envelope)
	if err != nil {
		return
	}

	h.mu.RLock()
	room := h.partyRooms[partyID]
	clients := make([]*Client, 0, len(room))
	for client := range room {
		if client.userID == userID {
			clients = append(clients, client)
		}
	}
	h.mu.RUnlock()

	for _, client := range clients {
		client.TrySend(raw)
	}
}

func (h *Hub) NotifyUser(userID uint, envelope Envelope) {
	raw, err := json.Marshal(envelope)
	if err != nil {
		return
	}

	h.mu.RLock()
	conns := h.userConns[userID]
	clients := make([]*Client, 0, len(conns))
	for client := range conns {
		clients = append(clients, client)
	}
	h.mu.RUnlock()

	for _, client := range clients {
		client.TrySend(raw)
	}
}

func (h *Hub) IsUserOnlineInParty(partyID string, userID uint) bool {
	h.mu.RLock()
	defer h.mu.RUnlock()

	room, ok := h.partyRooms[partyID]
	if !ok {
		return false
	}

	for client := range room {
		if client.userID == userID {
			return true
		}
	}
	return false
}
