package farm

import (
	_ "embed"
	"encoding/json"
	"fmt"
)

//go:embed names.gen.json
var namesJSON []byte

type Names struct {
	Items    map[string]string `json:"items"`
	Recipes  map[string]string `json:"recipes"`
	Machines map[string]string `json:"machines"`
	Animals  map[string]string `json:"animals"`
	Pens     map[string]string `json:"pens"`
}

func LoadNames() (*Names, error) {
	var n Names
	if err := json.Unmarshal(namesJSON, &n); err != nil {
		return nil, fmt.Errorf("decode farm names: %w", err)
	}
	return &n, nil
}
