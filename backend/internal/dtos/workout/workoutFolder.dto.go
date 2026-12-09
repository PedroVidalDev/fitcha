package dtos

import "fitcha/internal/models"

type CreateWorkoutFolderType struct {
	Name string `json:"name" binding:"required"`
}

type UpdateWorkoutFolderType struct {
	Name string `json:"name" binding:"required"`
}

type WorkoutFolderResponseType struct {
	ID       uint   `json:"id"`
	Name     string `json:"name"`
	Position int    `json:"position"`
}

func FromWorkoutFolderModel(folder models.WorkoutFolder) WorkoutFolderResponseType {
	return WorkoutFolderResponseType{
		ID:       folder.ID,
		Name:     folder.Name,
		Position: folder.Position,
	}
}

func FromWorkoutFolderModels(folders []models.WorkoutFolder) []WorkoutFolderResponseType {
	response := make([]WorkoutFolderResponseType, 0, len(folders))
	for _, folder := range folders {
		response = append(response, FromWorkoutFolderModel(folder))
	}
	return response
}
