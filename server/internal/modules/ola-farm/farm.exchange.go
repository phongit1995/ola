package olafarm

import (
	"context"
	"errors"

	"ola-chat-server/internal/ledger"
	"ola-chat-server/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

func exchangeResponse(row *models.FarmKenExchange) *ExchangeResponse {
	return &ExchangeResponse{OrderID: row.OrderID, Diamonds: row.Diamonds, Ken: row.Ken, KenAfter: row.KenAfter}
}

func (s *Service) SettleExchange(ctx context.Context, userID, orderID uuid.UUID, catalogVersion string) (*SettleResponse, error) {
	if _, err := s.config(catalogVersion); err != nil {
		return nil, err
	}
	resp := &SettleResponse{}
	err := s.repo.Transaction(ctx, func(tx *gorm.DB) error {
		row, err := lockFarm(tx, userID)
		if err != nil {
			return err
		}
		if row == nil {
			return ErrFarmNotOpened
		}
		now, err := nowMs(tx)
		if err != nil {
			return err
		}
		current, at, err := s.settled(row, now)
		if err != nil {
			return err
		}
		if resp.Snapshot, err = snapshotOf(row, current, at); err != nil {
			return err
		}
		done, err := findOperation(tx, row.ID, orderID)
		if err != nil {
			return err
		}
		if done != nil {
			resp.Completed = done.Kind == models.FarmOperationExchange
			return nil
		}
		return tx.Create(operation(row, models.FarmOperationCancelOrder, orderID, "", current.State, current.State)).Error
	})
	if err != nil {
		return nil, err
	}
	return resp, nil
}

func (s *Service) Exchange(ctx context.Context, userID, sessionID uuid.UUID, req *ExchangeRequest) (*ExchangeResponse, error) {
	cfg, err := s.config(req.CatalogVersion)
	if err != nil {
		return nil, err
	}
	var resp *ExchangeResponse
	charged := false
	err = s.repo.Transaction(ctx, func(tx *gorm.DB) error {
		user, err := ledger.LockUser(tx, userID)
		if err != nil {
			return err
		}
		active, err := sessionActive(tx, userID, sessionID)
		if err != nil {
			return err
		}
		if !active || !user.IsActive {
			return ErrSessionRevoked
		}
		row, err := lockFarm(tx, userID)
		if err != nil {
			return err
		}
		if row == nil {
			return ErrFarmNotOpened
		}
		if row.BlockedAt != nil {
			return ErrFarmBlocked
		}
		now, err := nowMs(tx)
		if err != nil {
			return err
		}
		current, at, err := s.settled(row, now)
		if err != nil {
			return err
		}
		done, err := findExchange(tx, req.OrderID)
		if err != nil {
			return err
		}
		if done != nil {
			if done.UserID != userID || done.Diamonds != req.Diamonds || done.Ken != req.Ken {
				return ErrFarmCommandReused
			}
			resp = exchangeResponse(done)
			resp.Snapshot, err = snapshotOf(row, current, at)
			return err
		}
		used, err := findOperation(tx, row.ID, req.OrderID)
		if err != nil {
			return err
		}
		if used != nil {
			return ErrExchangeCancelled
		}
		if !cfg.KenExchangeEnabled {
			return ErrExchangeClosed
		}
		rate := int(s.catalog.KenPerDiamond)
		if req.Diamonds > maxExchangeDiamonds || req.Ken != req.Diamonds*rate {
			return ErrExchangePrice
		}
		orderID, actorID := req.OrderID, userID
		txn, err := ledger.Debit(tx, user, req.Ken, ledger.Entry{
			Type:        models.KenTxTypeFarmDiamonds,
			Description: "ola farm diamonds",
			RefType:     "farm_exchange",
			RefID:       &orderID,
			ActorType:   models.KenActorUser,
			ActorID:     &actorID,
			Metadata:    models.JSONB{"diamonds": req.Diamonds, "kenPerDiamond": rate},
		})
		if errors.Is(err, ledger.ErrInsufficientKen) {
			return ErrExchangeKenShort
		}
		if err != nil {
			return err
		}
		before := *current.State
		current.State.Diamonds += int64(req.Diamonds)
		snapshot, err := s.store(tx, row, current, at)
		if err != nil {
			return err
		}
		order := &models.FarmKenExchange{
			OrderID:          req.OrderID,
			UserID:           userID,
			FarmID:           row.ID,
			Diamonds:         req.Diamonds,
			Ken:              req.Ken,
			KenPerDiamond:    rate,
			KenTransactionID: txn.ID,
			KenAfter:         user.Ken,
			DiamondsAfter:    current.State.Diamonds,
		}
		if err := tx.Create(order).Error; err != nil {
			return err
		}
		entry := operation(row, models.FarmOperationExchange, req.OrderID, "", &before, current.State)
		entry.Applied = 1
		if err := tx.Create(entry).Error; err != nil {
			return err
		}
		resp = exchangeResponse(order)
		resp.Snapshot = snapshot
		charged = true
		return nil
	})
	if err != nil {
		return nil, err
	}
	if charged {
		s.ken.EmitKenUpdate(userID, resp.KenAfter)
		s.logger.Infow("Exchanged ken for farm diamonds", "user_id", userID, "order_id", req.OrderID, "ken", req.Ken, "diamonds", req.Diamonds)
	}
	return resp, nil
}
