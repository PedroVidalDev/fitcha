package dtos

import "encoding/json"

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

type UpdateWorkoutType struct {
	Title       *string      `json:"title"`
	Description *string      `json:"description"`
	FolderID    NullableUint `json:"folderId"`
}
