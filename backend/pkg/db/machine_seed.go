package database

import (
	_ "embed"
	"encoding/json"
	"fmt"

	"fitcha/internal/models"
	"fitcha/internal/repositories"

	"gorm.io/gorm"
)

//go:embed catalog_machines.json
var catalogMachinesJSON []byte

type catalogMachineSeedItem struct {
	ID                string   `json:"id"`
	Slug              string   `json:"slug"`
	Name              string   `json:"name"`
	Description       string   `json:"description"`
	Instructions      []string `json:"instructions"`
	Photo             string   `json:"photo"`
	Images            []string `json:"images"`
	CategoryKey       string   `json:"categoryKey"`
	SubstitutionGroup string   `json:"substitutionGroup"`
	TrackingType      string   `json:"trackingType"`
	RequiresWeight    bool     `json:"requiresWeight"`
	Aliases           []string `json:"aliases"`
}

func loadCatalogMachines() ([]models.Machine, error) {
	var rawItems []catalogMachineSeedItem
	if err := json.Unmarshal(catalogMachinesJSON, &rawItems); err != nil {
		return nil, fmt.Errorf("erro ao ler catalog_machines.json: %w", err)
	}

	machines := make([]models.Machine, 0, len(rawItems))
	for _, item := range rawItems {
		trackingType, requiresWeight, err := models.NormalizeMachineTrackingConfig(
			item.TrackingType,
			item.RequiresWeight,
		)
		if err != nil {
			return nil, fmt.Errorf("configuracao invalida para maquina %q: %w", item.Slug, err)
		}

		images := make([]models.MachineImage, 0, len(item.Images))
		for position, imageURL := range item.Images {
			if imageURL == "" {
				continue
			}
			images = append(images, models.MachineImage{
				MachineID: item.ID,
				URL:       imageURL,
				Position:  position,
			})
		}

		photo := item.Photo
		if photo == "" && len(images) > 0 {
			photo = images[0].URL
		}

		machines = append(machines, models.Machine{
			ID:                item.ID,
			Slug:              item.Slug,
			Name:              item.Name,
			Description:       item.Description,
			Instructions:      models.StringList(item.Instructions),
			Photo:             photo,
			Images:            images,
			CategoryKey:       item.CategoryKey,
			SubstitutionGroup: item.SubstitutionGroup,
			TrackingType:      trackingType,
			RequiresWeight:    requiresWeight,
			Aliases:           models.StringList(item.Aliases),
		})
	}

	return machines, nil
}

func SeedCatalogMachines(db *gorm.DB) error {
	machines, err := loadCatalogMachines()
	if err != nil {
		return err
	}

	repo := repositories.NewMachineRepository(db)
	return repo.UpsertMany(machines)
}
