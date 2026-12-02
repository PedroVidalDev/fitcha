package models

import "time"

type MachineImage struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	MachineID string    `gorm:"size:16;not null;uniqueIndex:idx_machine_images_machine_position,priority:1" json:"machineId"`
	URL       string    `gorm:"type:text;not null" json:"url"`
	Position  int       `gorm:"not null;default:0;uniqueIndex:idx_machine_images_machine_position,priority:2" json:"position"`
	CreatedAt time.Time `json:"createdAt"`
}

func (MachineImage) TableName() string {
	return "tb_machine_images"
}
