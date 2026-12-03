package models

import (
	"encoding/json"
	"strings"

	"gorm.io/gorm"
)

type User struct {
	gorm.Model

	Name     string  `json:"name"`
	Email    string  `gorm:"unique" json:"email"`
	Password string  `json:"-"`
	GoogleID *string `gorm:"size:64" json:"-"`
	Avatar   string  `gorm:"type:text;not null;default:''" json:"avatar"`
	Credits  int     `gorm:"default:0" json:"credits"`
	Verified bool    `gorm:"default:false;not null" json:"verified"`
}

func (User) TableName() string {
	return "tb_users"
}

func (u User) HasPassword() bool {
	return strings.TrimSpace(u.Password) != ""
}

func (u User) MarshalJSON() ([]byte, error) {
	type Alias User
	return json.Marshal(&struct {
		Alias
		HasPassword bool `json:"hasPassword"`
	}{
		Alias:       (Alias)(u),
		HasPassword: u.HasPassword(),
	})
}
