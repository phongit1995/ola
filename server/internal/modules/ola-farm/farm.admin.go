package olafarm

import (
	"context"
	"time"

	"ola-chat-server/internal/game/games/farm"
	"ola-chat-server/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AdminView struct {
	Row      *models.Farm
	Farm     *farm.Farm
	SettleMs int64
}

type AdminEdit struct {
	Coins    int64
	Diamonds int64
	Note     string
}

func (s *Service) Catalog() *farm.Catalog {
	return s.catalog
}

func (s *Service) AdminView(ctx context.Context, userID uuid.UUID) (*AdminView, error) {
	row, err := s.repo.FindFarm(ctx, userID)
	if err != nil {
		return nil, err
	}
	if row == nil {
		return nil, ErrFarmNotFound
	}
	now, err := s.repo.NowMs(ctx)
	if err != nil {
		return nil, err
	}
	f, at, err := s.settled(row, now)
	if err != nil {
		return nil, err
	}
	return &AdminView{Row: row, Farm: f, SettleMs: at}, nil
}

func (s *Service) AdminAdjust(ctx context.Context, adminID, userID uuid.UUID, edit AdminEdit) error {
	if edit.Coins == 0 && edit.Diamonds == 0 {
		return ErrAdminEditEmpty
	}
	return s.adminChange(ctx, adminID, userID, models.FarmOperationAdminEdit, edit.Note, func(row *models.Farm, f *farm.Farm) (*farm.Farm, error) {
		f.State.Coins += edit.Coins
		f.State.Diamonds += edit.Diamonds
		if f.State.Coins < 0 || f.State.Diamonds < 0 {
			return nil, ErrAdminEditNegative
		}
		return f, nil
	})
}

func (s *Service) AdminReset(ctx context.Context, adminID, userID uuid.UUID, keepDiamonds bool, note string) error {
	return s.adminChange(ctx, adminID, userID, models.FarmOperationAdminReset, note, func(row *models.Farm, f *farm.Farm) (*farm.Farm, error) {
		next := farm.Restarted(s.catalog, f.State)
		if !keepDiamonds {
			next.State.Diamonds = s.catalog.StartingWallet.Diamonds
		}
		row.Epoch++
		return next, nil
	})
}

func (s *Service) AdminBlock(ctx context.Context, userID uuid.UUID, reason *string) error {
	values := map[string]any{"blocked_at": nil, "blocked_reason": nil}
	if reason != nil {
		values["blocked_at"], values["blocked_reason"] = time.Now(), *reason
	}
	return s.repo.Transaction(ctx, func(tx *gorm.DB) error {
		row, err := lockFarm(tx, userID)
		if err != nil {
			return err
		}
		if row == nil {
			return ErrFarmNotFound
		}
		return tx.Model(&models.Farm{}).Where("id = ?", row.ID).UpdateColumns(values).Error
	})
}

func (s *Service) adminChange(ctx context.Context, adminID, userID uuid.UUID, kind, note string, change func(row *models.Farm, f *farm.Farm) (*farm.Farm, error)) error {
	return s.repo.Transaction(ctx, func(tx *gorm.DB) error {
		row, err := lockFarm(tx, userID)
		if err != nil {
			return err
		}
		if row == nil {
			return ErrFarmNotFound
		}
		now, err := nowMs(tx)
		if err != nil {
			return err
		}
		current, at, err := s.settled(row, now)
		if err != nil {
			return err
		}
		before := *current.State
		next, err := change(row, current)
		if err != nil {
			return err
		}
		if err := next.Check(); err != nil {
			return ErrAdminEditRange
		}
		if _, err := s.save(tx, row, next, at, false); err != nil {
			return err
		}
		entry := operation(row, kind, uuid.New(), "", &before, next.State)
		entry.Applied = 1
		entry.AdminID = &adminID
		entry.Note = &note
		return tx.Create(entry).Error
	})
}
