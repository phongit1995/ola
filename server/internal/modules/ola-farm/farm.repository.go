package olafarm

import (
	"context"
	"time"

	"ola-chat-server/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	operationPruneEvery = 200
	operationRetention  = 30 * 24 * time.Hour
)

type Repository struct {
	db *gorm.DB
}

func NewRepository(db *gorm.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Transaction(ctx context.Context, fn func(tx *gorm.DB) error) error {
	return r.db.WithContext(ctx).Transaction(fn)
}

func firstOrNil[T any](query *gorm.DB) (*T, error) {
	var row T
	res := query.Limit(1).Find(&row)
	if res.Error != nil || res.RowsAffected == 0 {
		return nil, res.Error
	}
	return &row, nil
}

func (r *Repository) FindFarm(ctx context.Context, userID uuid.UUID) (*models.Farm, error) {
	return firstOrNil[models.Farm](r.db.WithContext(ctx).Where("user_id = ?", userID))
}

func (r *Repository) NowMs(ctx context.Context) (int64, error) {
	return nowMs(r.db.WithContext(ctx))
}

func nowMs(tx *gorm.DB) (int64, error) {
	var ms int64
	err := tx.Raw("SELECT (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint").Scan(&ms).Error
	return ms, err
}

func lockFarm(tx *gorm.DB, userID uuid.UUID) (*models.Farm, error) {
	return firstOrNil[models.Farm](tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("user_id = ?", userID))
}

func findOperation(tx *gorm.DB, farmID, commandID uuid.UUID) (*models.FarmOperation, error) {
	return firstOrNil[models.FarmOperation](tx.Where("farm_id = ? AND command_id = ?", farmID, commandID))
}

func createFarm(tx *gorm.DB, row *models.Farm) (bool, error) {
	res := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "user_id"}}, DoNothing: true}).Create(row)
	return res.RowsAffected == 1, res.Error
}

func saveFarm(tx *gorm.DB, row *models.Farm, played bool) error {
	values := map[string]any{
		"state":           row.State,
		"revision":        row.Revision,
		"epoch":           row.Epoch,
		"catalog_version": row.CatalogVersion,
		"settled_at_ms":   row.SettledAtMs,
	}
	if played {
		values["updated_at"] = time.Now()
	}
	return tx.Model(&models.Farm{}).Where("id = ?", row.ID).UpdateColumns(values).Error
}

func pruneOperations(tx *gorm.DB, row *models.Farm) error {
	if row.Revision%operationPruneEvery != 0 {
		return nil
	}
	return tx.Where("farm_id = ? AND kind = ? AND created_at < ?", row.ID, models.FarmOperationActions, time.Now().Add(-operationRetention)).
		Delete(&models.FarmOperation{}).Error
}

func sessionActive(tx *gorm.DB, userID, sessionID uuid.UUID) (bool, error) {
	var count int64
	err := tx.Model(&models.UserSession{}).Where("id = ? AND user_id = ? AND revoked_at IS NULL", sessionID, userID).Count(&count).Error
	return count == 1, err
}

func findExchange(tx *gorm.DB, orderID uuid.UUID) (*models.FarmKenExchange, error) {
	return firstOrNil[models.FarmKenExchange](tx.Where("order_id = ?", orderID))
}
