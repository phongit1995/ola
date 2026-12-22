package adminolafarm

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"time"

	"ola-chat-server/internal/game/games/farm"
	admincommon "ola-chat-server/internal/modules/admin/common"
	olafarm "ola-chat-server/internal/modules/ola-farm"
	"ola-chat-server/internal/utils"

	"github.com/google/uuid"
)

const maxStatsDays = 366

type Service struct {
	repo  *Repository
	farms *olafarm.Service
	names *farm.Names
}

func NewService(repo *Repository, farms *olafarm.Service) (*Service, error) {
	names, err := farm.LoadNames()
	if err != nil {
		return nil, err
	}
	return &Service{repo: repo, farms: farms, names: names}, nil
}

func (s *Service) listItem(row farmRow) FarmListItem {
	return FarmListItem{
		User:          admincommon.UserBriefOf(row.UserID, row.Username, row.FullName, row.Avatar),
		Level:         s.farms.Catalog().Level(row.XP),
		XP:            row.XP,
		Coins:         row.Coins,
		Diamonds:      row.Diamonds,
		KenSpent:      row.KenSpent,
		Blocked:       row.BlockedAt != nil,
		BlockedAt:     row.BlockedAt,
		BlockedReason: row.BlockedReason,
		CreatedAt:     row.CreatedAt,
		LastPlayedAt:  row.UpdatedAt,
	}
}

func (s *Service) ListFarms(ctx context.Context, f FarmListFilter, limit, offset int) (*utils.Page[FarmListItem], error) {
	rows, total, err := s.repo.ListFarms(ctx, f, limit, offset)
	if err != nil {
		return nil, err
	}
	items := make([]FarmListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, s.listItem(row))
	}
	return &utils.Page[FarmListItem]{Total: total, Limit: limit, Offset: offset, Items: items}, nil
}

func (s *Service) name(names map[string]string, key string) string {
	if name, ok := names[key]; ok {
		return name
	}
	return key
}

func (s *Service) Detail(ctx context.Context, userID uuid.UUID) (*FarmDetail, error) {
	view, err := s.farms.AdminView(ctx, userID)
	if err != nil {
		return nil, err
	}
	row, err := s.repo.FindFarm(ctx, userID)
	if err != nil {
		return nil, err
	}
	if row == nil {
		return nil, olafarm.ErrFarmNotFound
	}
	state := view.Farm.State
	row.XP, row.Coins, row.Diamonds = state.XP, state.Coins, state.Diamonds
	clock := func(at farm.Seconds) time.Time {
		return time.UnixMilli(view.SettleMs + int64(at-state.Time))
	}
	raw, err := json.Marshal(state)
	if err != nil {
		return nil, err
	}
	detail := &FarmDetail{
		Summary:        s.listItem(*row),
		Epoch:          view.Row.Epoch,
		Revision:       view.Row.Revision,
		CatalogVersion: view.Row.CatalogVersion,
		SettledAt:      time.UnixMilli(view.SettleMs),
		Earned:         state.Earned,
		Harvested:      state.Harvested,
		Sold:           state.Sold,
		Fields:         FieldsView{Planted: []PlotView{}},
		Pens:           []PenView{},
		Machines:       []MachineView{},
		Inventory:      []ItemView{},
		State:          raw,
	}
	crops := map[int]string{}
	for _, crop := range s.farms.Catalog().Crops {
		crops[crop.ID] = s.name(s.names.Items, crop.Item)
	}
	for _, plot := range state.Plots {
		if plot.Residents != nil {
			pen := PenView{
				Plot:     plot.ID,
				Name:     s.name(s.names.Pens, plot.Residents.Species),
				Animal:   s.name(s.names.Animals, plot.Residents.Species),
				Animals:  len(plot.Residents.Animals),
				Capacity: plot.Residents.Capacity,
			}
			for _, animal := range plot.Residents.Animals {
				if animal.Job == nil {
					continue
				}
				if animal.Job.Ready <= state.Time {
					pen.Ready++
				} else {
					pen.Working++
				}
			}
			detail.Pens = append(detail.Pens, pen)
			continue
		}
		if plot.Group != "crop" {
			continue
		}
		detail.Fields.Total++
		if !plot.Unlocked {
			continue
		}
		detail.Fields.Unlocked++
		if plot.Crop == nil {
			continue
		}
		readyAt := clock(plot.Ready)
		detail.Fields.Planted = append(detail.Fields.Planted, PlotView{
			ID:      plot.ID,
			Level:   plot.Level,
			Crop:    crops[*plot.Crop],
			ReadyAt: &readyAt,
			Ready:   plot.Ready <= state.Time,
		})
	}
	recipe := func(id int) string { return s.name(s.names.Recipes, strconv.Itoa(id)) }
	for _, m := range state.Machines {
		machine := MachineView{
			ID:         m.ID,
			Name:       s.name(s.names.Machines, strconv.Itoa(m.Type)),
			BuildingID: m.BuildingID,
			Capacity:   m.Capacity,
			Waiting:    []string{},
			Tray:       []string{},
		}
		if m.Job != nil {
			machine.Job = &JobView{Name: recipe(m.Job.Product), ReadyAt: clock(m.Job.Ready), Ready: m.Job.Ready <= state.Time}
		}
		for _, job := range m.Waiting {
			machine.Waiting = append(machine.Waiting, recipe(job.Product))
		}
		for _, batch := range m.Tray {
			machine.Tray = append(machine.Tray, recipe(batch.Product))
		}
		detail.Machines = append(detail.Machines, machine)
	}
	for key, quantity := range state.Inventory {
		if quantity > 0 {
			detail.Inventory = append(detail.Inventory, ItemView{Key: key, Name: s.name(s.names.Items, key), Quantity: quantity})
		}
	}
	sort.Slice(detail.Inventory, func(i, j int) bool { return detail.Inventory[i].Name < detail.Inventory[j].Name })
	return detail, nil
}

func (s *Service) Operations(ctx context.Context, userID uuid.UUID, kind string, limit, offset int) (*utils.Page[OperationItem], error) {
	rows, total, err := s.repo.ListOperations(ctx, userID, kind, limit, offset)
	if err != nil {
		return nil, err
	}
	items := make([]OperationItem, 0, len(rows))
	for _, row := range rows {
		item := OperationItem{
			ID:            row.ID,
			Kind:          row.Kind,
			Applied:       row.Applied,
			ErrorCode:     row.ErrorCode,
			Actions:       row.Actions,
			CoinsDelta:    row.CoinsDelta,
			DiamondsDelta: row.DiamondsDelta,
			XPDelta:       row.XPDelta,
			CoinsAfter:    row.CoinsAfter,
			DiamondsAfter: row.DiamondsAfter,
			Note:          row.Note,
			CreatedAt:     row.CreatedAt,
		}
		if row.AdminID != nil {
			item.Admin = &AdminBrief{ID: row.AdminID.String()}
			if row.AdminUsername != nil {
				item.Admin.Username = *row.AdminUsername
			}
			if row.AdminFullName != nil {
				item.Admin.FullName = *row.AdminFullName
			}
		}
		items = append(items, item)
	}
	return &utils.Page[OperationItem]{Total: total, Limit: limit, Offset: offset, Items: items}, nil
}

func (s *Service) Exchanges(ctx context.Context, userID uuid.UUID, limit, offset int) (*utils.Page[ExchangeItem], error) {
	rows, total, err := s.repo.ListExchanges(ctx, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	items := make([]ExchangeItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, ExchangeItem{
			OrderID:       row.OrderID.String(),
			Diamonds:      row.Diamonds,
			Ken:           row.Ken,
			KenPerDiamond: row.KenPerDiamond,
			KenAfter:      row.KenAfter,
			DiamondsAfter: row.DiamondsAfter,
			CreatedAt:     row.CreatedAt,
		})
	}
	return &utils.Page[ExchangeItem]{Total: total, Limit: limit, Offset: offset, Items: items}, nil
}

func (s *Service) Stats(ctx context.Context, from, to time.Time) (*StatsResponse, error) {
	if !to.After(from) || to.Sub(from) > maxStatsDays*24*time.Hour {
		return nil, utils.NewHTTPError(http.StatusBadRequest, "khoảng thời gian phải từ 1 tới 366 ngày")
	}
	overview, err := s.repo.Overview(ctx, from, to)
	if err != nil {
		return nil, err
	}
	daily, err := s.repo.Daily(ctx, from, to)
	if err != nil {
		return nil, err
	}
	levels := []LevelCount{}
	if thresholds := s.farms.Catalog().LevelThresholds(); len(thresholds) > 0 {
		if levels, err = s.repo.Levels(ctx, thresholds); err != nil {
			return nil, err
		}
	}
	return &StatsResponse{Overview: overview, Daily: daily, Levels: levels}, nil
}
