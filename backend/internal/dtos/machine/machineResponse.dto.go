package dtos

import "fitcha/internal/models"

type MachineResponseType struct {
	ID                string            `json:"id"`
	CatalogMachineID  string            `json:"catalogMachineId,omitempty"`
	Name              string            `json:"name"`
	Description       string            `json:"description,omitempty"`
	Instructions      models.StringList `json:"instructions,omitempty"`
	Photo             string            `json:"photo,omitempty"`
	Images            []string          `json:"images,omitempty"`
	CategoryKey       string            `json:"categoryKey"`
	SubstitutionGroup string            `json:"substitutionGroup,omitempty"`
	TrackingType      string            `json:"trackingType"`
	RequiresWeight    bool              `json:"requiresWeight"`
}

type CatalogMachineResponseType struct {
	ID                string            `json:"id"`
	Slug              string            `json:"slug"`
	Name              string            `json:"name"`
	Description       string            `json:"description,omitempty"`
	Instructions      models.StringList `json:"instructions"`
	Photo             string            `json:"photo,omitempty"`
	Images            []string          `json:"images"`
	CategoryKey       string            `json:"categoryKey"`
	SubstitutionGroup string            `json:"substitutionGroup,omitempty"`
	TrackingType      string            `json:"trackingType"`
	RequiresWeight    bool              `json:"requiresWeight"`
	Aliases           models.StringList `json:"aliases"`
}

func collectUniqueImages(primaryPhotos []string, machineImages []models.MachineImage) []string {
	images := make([]string, 0, len(primaryPhotos)+len(machineImages))
	seen := make(map[string]struct{}, len(primaryPhotos)+len(machineImages))

	appendUnique := func(url string) {
		if url == "" {
			return
		}
		if _, exists := seen[url]; exists {
			return
		}
		seen[url] = struct{}{}
		images = append(images, url)
	}

	for _, url := range primaryPhotos {
		appendUnique(url)
	}
	for _, image := range machineImages {
		appendUnique(image.URL)
	}

	return images
}

func FromMachineModel(machine models.UserMachine) MachineResponseType {
	name := machine.Name
	description := machine.Description
	photo := machine.Photo
	categoryKey := machine.CategoryKey
	trackingType := machine.EffectiveTrackingType()
	requiresWeight := machine.EffectiveRequiresWeight()
	catalogMachineID := ""
	substitutionGroup := ""
	var instructions models.StringList
	var catalogPhoto string
	var catalogImages []models.MachineImage

	if machine.Machine != nil {
		catalogMachineID = machine.Machine.ID
		if machine.Machine.Name != "" {
			name = machine.Machine.Name
		}
		if description == "" && machine.Machine.Description != "" {
			description = machine.Machine.Description
		}
		if len(machine.Machine.Instructions) > 0 {
			instructions = machine.Machine.Instructions
		}
		if machine.Machine.CategoryKey != "" {
			categoryKey = machine.Machine.CategoryKey
		}
		substitutionGroup = machine.Machine.SubstitutionGroup
		trackingType = machine.Machine.EffectiveTrackingType()
		requiresWeight = machine.Machine.EffectiveRequiresWeight()
		catalogPhoto = machine.Machine.Photo
		catalogImages = machine.Machine.Images
		if photo == "" {
			photo = catalogPhoto
		}
	}

	images := collectUniqueImages([]string{machine.Photo, catalogPhoto}, catalogImages)
	if photo == "" && len(images) > 0 {
		photo = images[0]
	}

	return MachineResponseType{
		ID:                machine.ID,
		CatalogMachineID:  catalogMachineID,
		Name:              name,
		Description:       description,
		Instructions:      instructions,
		Photo:             photo,
		Images:            images,
		CategoryKey:       categoryKey,
		SubstitutionGroup: substitutionGroup,
		TrackingType:      trackingType,
		RequiresWeight:    requiresWeight,
	}
}

func FromMachineModels(machines []models.UserMachine) []MachineResponseType {
	response := make([]MachineResponseType, 0, len(machines))

	for _, machine := range machines {
		response = append(response, FromMachineModel(machine))
	}

	return response
}

func FromCatalogMachineModel(machine models.Machine) CatalogMachineResponseType {
	instructions := machine.Instructions
	if instructions == nil {
		instructions = models.StringList{}
	}
	aliases := machine.Aliases
	if aliases == nil {
		aliases = models.StringList{}
	}

	images := collectUniqueImages([]string{machine.Photo}, machine.Images)
	photo := machine.Photo
	if photo == "" && len(images) > 0 {
		photo = images[0]
	}

	return CatalogMachineResponseType{
		ID:                machine.ID,
		Slug:              machine.Slug,
		Name:              machine.Name,
		Description:       machine.Description,
		Instructions:      instructions,
		Photo:             photo,
		Images:            images,
		CategoryKey:       machine.CategoryKey,
		SubstitutionGroup: machine.SubstitutionGroup,
		TrackingType:      machine.EffectiveTrackingType(),
		RequiresWeight:    machine.EffectiveRequiresWeight(),
		Aliases:           aliases,
	}
}

func FromCatalogMachineModels(machines []models.Machine) []CatalogMachineResponseType {
	response := make([]CatalogMachineResponseType, 0, len(machines))

	for _, machine := range machines {
		response = append(response, FromCatalogMachineModel(machine))
	}

	return response
}
