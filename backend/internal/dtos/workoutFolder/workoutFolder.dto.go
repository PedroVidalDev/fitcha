package dtos

import (
	"encoding/json"
	"fitcha/internal/models"
)

type NullableUint struct {
	Set   bool
	Value *uint
}

func (n *NullableUint) UnmarshalJSON(data []byte) error {
	n.Set = true
	if string(data) == "null" {
		n.Value = nil
		return nil
	}

	var value uint
	if err := json.Unmarshal(data, &value); err != nil {
		return err
	}
	n.Value = &value
	return nil
}

type CreateWorkoutFolderType struct {
	Name           string `json:"name" binding:"required"`
	ParentFolderID *uint  `json:"parentFolderId"`
}

type UpdateWorkoutFolderType struct {
	Name           *string      `json:"name"`
	ParentFolderID NullableUint `json:"parentFolderId"`
}

type WorkoutFolderResponseType struct {
	ID             uint   `json:"id"`
	ParentFolderID *uint  `json:"parentFolderId,omitempty"`
	Name           string `json:"name"`
	Position       int    `json:"position"`
}

func FromWorkoutFolderModel(folder models.WorkoutFolder) WorkoutFolderResponseType {
	return WorkoutFolderResponseType{
		ID:             folder.ID,
		ParentFolderID: folder.ParentFolderID,
		Name:           folder.Name,
		Position:       folder.Position,
	}
}

func FromWorkoutFolderModels(folders []models.WorkoutFolder) []WorkoutFolderResponseType {
	response := make([]WorkoutFolderResponseType, 0, len(folders))
	for _, folder := range folders {
		response = append(response, FromWorkoutFolderModel(folder))
	}
	return response
}
