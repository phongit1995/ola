package olafarm

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"

	"ola-chat-server/internal/game/games/farm"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/modules/setting"
	"ola-chat-server/internal/transport/websocket"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/gorm"
)

type settingReader interface {
	GetOlaFarm() (setting.OlaFarmConfig, error)
}

type kenNotifier interface {
	EmitKenUpdate(userID uuid.UUID, ken int)
}

type Service struct {
	repo     *Repository
	catalog  *farm.Catalog
	settings settingReader
	ken      kenNotifier
	logger   *zap.SugaredLogger
}

func NewService(repo *Repository, catalog *farm.Catalog, settings *setting.Service, wsServer *websocket.Server, logger *zap.SugaredLogger) *Service {
	return &Service{repo: repo, catalog: catalog, settings: settings, ken: wsServer, logger: logger.Named("[ola_farm_service]")}
}

type farmCommand struct {
	id       uuid.UUID
	kind     string
	epoch    int
	revision int64
	payload  any
	apply    func(current *farm.Farm) (*farm.Farm, int, error)
	actions  any
}

func (s *Service) config(catalogVersion string) (setting.OlaFarmConfig, error) {
	cfg, err := s.settings.GetOlaFarm()
	if err != nil {
		return cfg, err
	}
	if !cfg.Enabled {
		return cfg, ErrFarmDisabled
	}
	if catalogVersion != s.catalog.Version {
		return cfg, ErrFarmCatalog
	}
	return cfg, nil
}

func requestHash(payload any) (string, error) {
	data, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:]), nil
}

func (s *Service) settled(row *models.Farm, now int64) (*farm.Farm, int64, error) {
	f, err := farm.Load(s.catalog, row.State)
	if err != nil {
		return nil, 0, fmt.Errorf("farm %s: %w", row.ID, err)
	}
	if row.CatalogVersion != s.catalog.Version {
		f.RepairLayout()
	}
	at := max(row.SettledAtMs, now)
	f.Advance(farm.Seconds(at - row.SettledAtMs))
	return f, at, nil
}

func snapshotOf(row *models.Farm, f *farm.Farm, at int64) (Snapshot, error) {
	state, err := json.Marshal(f.State)
	return Snapshot{Epoch: row.Epoch, Revision: row.Revision, ServerTime: at, State: state}, err
}

func (s *Service) snapshot(row *models.Farm, now int64) (Snapshot, error) {
	f, at, err := s.settled(row, now)
	if err != nil {
		return Snapshot{}, err
	}
	return snapshotOf(row, f, at)
}

func operation(row *models.Farm, kind string, commandID uuid.UUID, hash string, before, after *farm.State) *models.FarmOperation {
	return &models.FarmOperation{
		FarmID:        row.ID,
		CommandID:     commandID,
		Kind:          kind,
		RequestHash:   hash,
		Epoch:         row.Epoch,
		Revision:      row.Revision,
		CoinsDelta:    after.Coins - before.Coins,
		DiamondsDelta: after.Diamonds - before.Diamonds,
		XPDelta:       after.XP - before.XP,
		CoinsAfter:    after.Coins,
		DiamondsAfter: after.Diamonds,
	}
}

func (s *Service) store(tx *gorm.DB, row *models.Farm, f *farm.Farm, at int64) (Snapshot, error) {
	return s.save(tx, row, f, at, true)
}

func (s *Service) save(tx *gorm.DB, row *models.Farm, f *farm.Farm, at int64, played bool) (Snapshot, error) {
	if err := f.Check(); err != nil {
		return Snapshot{}, fmt.Errorf("farm %s: %w", row.ID, err)
	}
	row.Revision++
	row.SettledAtMs = at
	row.CatalogVersion = s.catalog.Version
	snapshot, err := snapshotOf(row, f, at)
	if err != nil {
		return Snapshot{}, err
	}
	row.State = snapshot.State
	return snapshot, saveFarm(tx, row, played)
}

func (s *Service) Open(ctx context.Context, userID uuid.UUID, catalogVersion string) (*OpenResponse, error) {
	cfg, err := s.config(catalogVersion)
	if err != nil {
		return nil, err
	}
	row, err := s.repo.FindFarm(ctx, userID)
	if err != nil {
		return nil, err
	}
	if row == nil {
		if err := s.create(ctx, userID); err != nil {
			return nil, err
		}
		if row, err = s.repo.FindFarm(ctx, userID); err != nil {
			return nil, err
		}
		if row == nil {
			return nil, errors.New("farm is missing right after it was created")
		}
	}
	if row.BlockedAt != nil {
		return nil, ErrFarmBlocked
	}
	now, err := s.repo.NowMs(ctx)
	if err != nil {
		return nil, err
	}
	snapshot, err := s.snapshot(row, now)
	if err != nil {
		return nil, err
	}
	return &OpenResponse{Snapshot: snapshot, KenExchangeEnabled: cfg.KenExchangeEnabled}, nil
}

func (s *Service) create(ctx context.Context, userID uuid.UUID) error {
	return s.repo.Transaction(ctx, func(tx *gorm.DB) error {
		now, err := nowMs(tx)
		if err != nil {
			return err
		}
		f := farm.New(s.catalog)
		state, err := json.Marshal(f.State)
		if err != nil {
			return err
		}
		row := &models.Farm{ID: uuid.New(), UserID: userID, State: state, Revision: 1, Epoch: 1, CatalogVersion: s.catalog.Version, SettledAtMs: now}
		created, err := createFarm(tx, row)
		if err != nil || !created {
			return err
		}
		return tx.Create(operation(row, models.FarmOperationCreate, uuid.New(), "", &farm.State{}, f.State)).Error
	})
}

func (s *Service) Actions(ctx context.Context, userID uuid.UUID, req *ActionsRequest) (*CommandResponse, error) {
	if _, err := s.config(req.CatalogVersion); err != nil {
		return nil, err
	}
	return s.run(ctx, userID, farmCommand{
		id:       req.CommandID,
		kind:     models.FarmOperationActions,
		epoch:    req.Epoch,
		revision: req.Revision,
		payload:  req,
		actions:  req.Actions,
		apply: func(current *farm.Farm) (*farm.Farm, int, error) {
			for i, action := range req.Actions {
				next, err := current.Clone()
				if err != nil {
					return nil, 0, err
				}
				if err := next.Apply(action); err != nil {
					return current, i, err
				}
				current = next
			}
			return current, len(req.Actions), nil
		},
	})
}

func (s *Service) Restart(ctx context.Context, userID uuid.UUID, req *RestartRequest) (*CommandResponse, error) {
	if _, err := s.config(req.CatalogVersion); err != nil {
		return nil, err
	}
	return s.run(ctx, userID, farmCommand{
		id:       req.CommandID,
		kind:     models.FarmOperationRestart,
		epoch:    req.Epoch,
		revision: req.Revision,
		payload:  req,
		apply: func(current *farm.Farm) (*farm.Farm, int, error) {
			return farm.Restarted(s.catalog, current.State), 1, nil
		},
	})
}

func (s *Service) run(ctx context.Context, userID uuid.UUID, command farmCommand) (*CommandResponse, error) {
	hash, err := requestHash(command.payload)
	if err != nil {
		return nil, err
	}
	var resp *CommandResponse
	err = s.repo.Transaction(ctx, func(tx *gorm.DB) error {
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
		done, err := findOperation(tx, row.ID, command.id)
		if err != nil {
			return err
		}
		current, at, err := s.settled(row, now)
		if err != nil {
			return err
		}
		resp = &CommandResponse{Status: StatusOK}
		if done != nil {
			if done.RequestHash != hash {
				return ErrFarmCommandReused
			}
			resp.Applied = done.Applied
			if done.ErrorCode != nil {
				resp.Status, resp.ErrorCode = StatusRejected, *done.ErrorCode
			}
			resp.Snapshot, err = snapshotOf(row, current, at)
			return err
		}
		if command.epoch != row.Epoch || command.revision != row.Revision {
			resp.Status = StatusStale
			resp.Snapshot, err = snapshotOf(row, current, at)
			return err
		}
		before := *current.State
		next, applied, applyErr := command.apply(current)
		var rule farm.RuleError
		if applyErr != nil && !errors.As(applyErr, &rule) {
			return applyErr
		}
		resp.Applied = applied
		if applyErr != nil {
			resp.Status, resp.ErrorCode = StatusRejected, string(rule)
		}
		if command.kind == models.FarmOperationRestart {
			row.Epoch++
		}
		if applied == 0 {
			resp.Snapshot, err = snapshotOf(row, current, at)
		} else {
			resp.Snapshot, err = s.store(tx, row, next, at)
		}
		if err != nil {
			return err
		}
		entry := operation(row, command.kind, command.id, hash, &before, next.State)
		entry.Applied = applied
		if applyErr != nil {
			entry.ErrorCode = &resp.ErrorCode
		}
		if command.actions != nil {
			if entry.Actions, err = json.Marshal(command.actions); err != nil {
				return err
			}
		}
		if err := tx.Create(entry).Error; err != nil {
			return err
		}
		if applied == 0 {
			return nil
		}
		return pruneOperations(tx, row)
	})
	if err != nil {
		return nil, err
	}
	return resp, nil
}
