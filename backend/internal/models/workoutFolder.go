package models

import "time"

type WorkoutFolder struct {
	ID             uint           `gorm:"primaryKey" json:"id"`
	CreatedAt      time.Time      `json:"createdAt"`
	UpdatedAt      time.Time      `json:"updatedAt"`
	UserID         uint           `gorm:"index;not null" json:"userId"`
	ParentFolderID *uint          `gorm:"index" json:"parentFolderId,omitempty"`
	Name           string         `gorm:"size:120;not null" json:"name"`
	Position       int            `gorm:"not null;default:0" json:"position"`
	ParentFolder   *WorkoutFolder `gorm:"foreignKey:ParentFolderID;constraint:OnDelete:SET NULL;" json:"-"`
}

func (WorkoutFolder) TableName() string {
	return "tb_workout_folders"
}
