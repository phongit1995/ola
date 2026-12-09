package setting

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"

	"ola-chat-server/internal/models"
)

const (
	KeyVipDeleteReward = "vip_delete_reward"

	VipDeleteRewardMaxDays = 3650
)

type VipDeleteRewardConfig struct {
	Days int `json:"days"`
}

func validVipDeleteRewardDays(days int) bool {
	return days >= 0 && days <= VipDeleteRewardMaxDays
}

func (s *Service) GetVipDeleteReward() (VipDeleteRewardConfig, error) {
	cfg := VipDeleteRewardConfig{}
	err := s.getInto(KeyVipDeleteReward, &cfg)
	if !validVipDeleteRewardDays(cfg.Days) {
		s.logger.Warnw("Invalid vip_delete_reward days in app_settings, using 0", "days", cfg.Days)
		cfg.Days = 0
	}
	return cfg, err
}

func ValidateVipDeleteRewardValue(value models.JSONB) error {
	raw, err := json.Marshal(value)
	if err != nil {
		return errors.New("invalid vip_delete_reward config")
	}
	var cfg struct {
		Days *int `json:"days"`
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&cfg); err != nil {
		return errors.New("invalid vip_delete_reward config: " + err.Error())
	}
	if cfg.Days == nil {
		return errors.New("cấu hình xoá VIP cần có days")
	}
	if !validVipDeleteRewardDays(*cfg.Days) {
		return fmt.Errorf("số ngày phải từ 0 đến %d", VipDeleteRewardMaxDays)
	}
	return nil
}
