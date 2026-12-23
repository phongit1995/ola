package setting

import (
	"bytes"
	"encoding/json"
	"errors"

	"ola-chat-server/internal/models"
)

const KeyOlaFarm = "ola_farm"

type OlaFarmConfig struct {
	Enabled            bool `json:"enabled"`
	KenExchangeEnabled bool `json:"kenExchangeEnabled"`
}

func DefaultOlaFarmConfig() OlaFarmConfig {
	return OlaFarmConfig{Enabled: true, KenExchangeEnabled: false}
}

func (s *Service) GetOlaFarm() (OlaFarmConfig, error) {
	cfg := DefaultOlaFarmConfig()
	err := s.getInto(KeyOlaFarm, &cfg)
	return cfg, err
}

func ValidateOlaFarmValue(value models.JSONB) error {
	raw, err := json.Marshal(value)
	if err != nil {
		return errors.New("invalid ola farm config")
	}
	var cfg struct {
		Enabled            *bool `json:"enabled"`
		KenExchangeEnabled *bool `json:"kenExchangeEnabled"`
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&cfg); err != nil {
		return errors.New("invalid ola farm config: " + err.Error())
	}
	if cfg.Enabled == nil || cfg.KenExchangeEnabled == nil {
		return errors.New("cấu hình nông trại cần đủ enabled và kenExchangeEnabled")
	}
	return nil
}
