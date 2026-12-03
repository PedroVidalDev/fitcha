package models

import "time"

type UserFriend struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UserID    uint      `gorm:"not null;uniqueIndex:idx_tb_user_friends_pair,priority:1" json:"userId"`
	FriendID  uint      `gorm:"not null;uniqueIndex:idx_tb_user_friends_pair,priority:2;index:idx_tb_user_friends_friend_id" json:"friendId"`
	CreatedAt time.Time `json:"createdAt"`
	User      User      `gorm:"foreignKey:UserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
	Friend    User      `gorm:"foreignKey:FriendID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (UserFriend) TableName() string {
	return "tb_user_friends"
}
