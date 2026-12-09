package dtos

type ReorderWorkoutMachinesType struct {
	MachineIDs []string `json:"machineIds" binding:"required"`
}
