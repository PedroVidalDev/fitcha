package dtos

type ExchangeGoogleTicketType struct {
	Ticket string `json:"ticket" binding:"required"`
}
