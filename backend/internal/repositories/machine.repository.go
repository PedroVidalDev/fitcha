package repositories

import (
	"fitcha/internal/models"
	"strings"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type IMachineRepository interface {
	FindAll() ([]models.Machine, error)
	FindPage(filters MachineSearchFilters) ([]models.Machine, int64, error)
	FindByID(machineID string) (models.Machine, error)
	Create(machine models.Machine) (models.Machine, error)
	Update(machine models.Machine) (models.Machine, error)
	UpsertMany(machines []models.Machine) error
}

type MachineSearchFilters struct {
	Query             string
	CategoryKey       string
	SubstitutionGroup string
	TrackingType      string
	RequiresWeight    *bool
	ExcludeIDs        []string
	Page              int
	Limit             int
}

type machineRepository struct {
	db *gorm.DB
}

func NewMachineRepository(db *gorm.DB) IMachineRepository {
	return &machineRepository{db: db}
}

func preloadOrderedMachineImages(db *gorm.DB) *gorm.DB {
	return db.Order("position asc, id asc")
}

func (r *machineRepository) FindAll() ([]models.Machine, error) {
	var machines []models.Machine

	if err := r.db.
		Preload("Images", preloadOrderedMachineImages).
		Order("category_key asc, name asc").
		Find(&machines).Error; err != nil {
		return []models.Machine{}, err
	}

	return machines, nil
}

func (r *machineRepository) FindPage(filters MachineSearchFilters) ([]models.Machine, int64, error) {
	query := r.db.Model(&models.Machine{})

	if filters.Query != "" {
		search := "%" + strings.ToLower(filters.Query) + "%"
		query = query.Where(
			"LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(CAST(aliases AS TEXT)) LIKE ?",
			search,
			search,
			search,
			search,
		)
	}
	if filters.CategoryKey != "" {
		query = query.Where("category_key = ?", filters.CategoryKey)
	}
	if filters.SubstitutionGroup != "" {
		query = query.Where("substitution_group = ?", filters.SubstitutionGroup)
	}
	if filters.TrackingType != "" {
		query = query.Where("tracking_type = ?", filters.TrackingType)
	}
	if filters.RequiresWeight != nil {
		query = query.Where("requires_weight = ?", *filters.RequiresWeight)
	}
	if len(filters.ExcludeIDs) > 0 {
		query = query.Where("id NOT IN ?", filters.ExcludeIDs)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return []models.Machine{}, 0, err
	}

	var machines []models.Machine
	if err := query.
		Select("tb_machines.*").
		Preload("Images", preloadOrderedMachineImages).
		Order("LOWER(name) asc, id asc").
		Offset((filters.Page - 1) * filters.Limit).
		Limit(filters.Limit).
		Find(&machines).
		Error; err != nil {
		return []models.Machine{}, 0, err
	}

	return machines, total, nil
}

func (r *machineRepository) FindByID(machineID string) (models.Machine, error) {
	var machine models.Machine

	if err := r.db.
		Preload("Images", preloadOrderedMachineImages).
		Where("id = ?", machineID).
		First(&machine).Error; err != nil {
		return models.Machine{}, err
	}

	return machine, nil
}

func (r *machineRepository) Create(machine models.Machine) (models.Machine, error) {
	if err := r.db.Create(&machine).Error; err != nil {
		return models.Machine{}, err
	}

	return machine, nil
}

func (r *machineRepository) Update(machine models.Machine) (models.Machine, error) {
	if err := r.db.Save(&machine).Error; err != nil {
		return models.Machine{}, err
	}

	return machine, nil
}

func (r *machineRepository) UpsertMany(machines []models.Machine) error {
	if len(machines) == 0 {
		return nil
	}

	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.
			Omit("Images").
			Clauses(clause.OnConflict{
				Columns: []clause.Column{{Name: "slug"}},
				DoUpdates: clause.Assignments(map[string]any{
					"name":               gorm.Expr("EXCLUDED.name"),
					"description":        gorm.Expr("EXCLUDED.description"),
					"instructions":       gorm.Expr("EXCLUDED.instructions"),
					"photo":              gorm.Expr("COALESCE(NULLIF(tb_machines.photo, ''), EXCLUDED.photo)"),
					"category_key":       gorm.Expr("EXCLUDED.category_key"),
					"substitution_group": gorm.Expr("EXCLUDED.substitution_group"),
					"tracking_type":      gorm.Expr("EXCLUDED.tracking_type"),
					"requires_weight":    gorm.Expr("EXCLUDED.requires_weight"),
					"aliases":            gorm.Expr("EXCLUDED.aliases"),
					"updated_at":         gorm.Expr("EXCLUDED.updated_at"),
				}),
			}).
			CreateInBatches(&machines, 100).Error; err != nil {
			return err
		}

		slugs := make([]string, 0, len(machines))
		for _, machine := range machines {
			slugs = append(slugs, machine.Slug)
		}

		var persisted []struct {
			ID   string
			Slug string
		}
		if err := tx.Model(&models.Machine{}).
			Select("id", "slug").
			Where("slug IN ?", slugs).
			Find(&persisted).Error; err != nil {
			return err
		}

		idBySlug := make(map[string]string, len(persisted))
		for _, row := range persisted {
			idBySlug[row.Slug] = row.ID
		}

		allImages := make([]models.MachineImage, 0, len(machines)*2)
		for _, machine := range machines {
			if len(machine.Images) == 0 {
				continue
			}

			machineID, ok := idBySlug[machine.Slug]
			if !ok {
				machineID = machine.ID
			}

			if err := tx.
				Where("machine_id = ? AND position >= ?", machineID, len(machine.Images)).
				Delete(&models.MachineImage{}).Error; err != nil {
				return err
			}

			for position, image := range machine.Images {
				if strings.TrimSpace(image.URL) == "" {
					continue
				}
				allImages = append(allImages, models.MachineImage{
					MachineID: machineID,
					URL:       image.URL,
					Position:  position,
				})
			}
		}

		if len(allImages) == 0 {
			return nil
		}

		return tx.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "machine_id"}, {Name: "position"}},
			DoUpdates: clause.Assignments(map[string]any{
				"url": gorm.Expr("EXCLUDED.url"),
			}),
		}).CreateInBatches(&allImages, 200).Error
	})
}
