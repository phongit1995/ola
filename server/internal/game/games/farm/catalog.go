package farm

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"math"
)

//go:generate npm --prefix ../../../../../game/ola-farm run server:data

//go:embed catalog.gen.json
var catalogJSON []byte

const (
	groupCrop = "crop"
	groupPen  = "pen"
	groupPond = "pond"

	tabGoods = "goods"

	feedMillType    = 5
	basePlotCount   = 50
	mappedPlotCount = 22
	maxSafeInteger  = 1<<53 - 1
)

type Seconds int64

type ItemAmount struct {
	Key      string `json:"key"`
	Quantity int64  `json:"quantity"`
}

type Wallet struct {
	Coins    int64 `json:"coins"`
	Diamonds int64 `json:"diamonds"`
	XP       int64 `json:"xp"`
}

type Curve struct {
	MaxLevel            int64 `json:"maxLevel"`
	BaseXP              int64 `json:"baseXP"`
	LinearXP            int64 `json:"linearXP"`
	QuadraticAfterLevel int64 `json:"quadraticAfterLevel"`
	QuadraticXP         int64 `json:"quadraticXP"`
}

type BuildXP struct {
	Machine   int64 `json:"machine"`
	Pen       int64 `json:"pen"`
	PenSlot   int64 `json:"penSlot"`
	QueueSlot int64 `json:"queueSlot"`
	Field     int64 `json:"field"`
}

type Experience struct {
	PlantingXP      int64   `json:"plantingXP"`
	SaleCoinsPerXP  int64   `json:"saleCoinsPerXP"`
	LevelUpDiamonds int64   `json:"levelUpDiamonds"`
	BuildXP         BuildXP `json:"buildXP"`
	Curve           Curve   `json:"curve"`
}

type Refunds struct {
	CropCancelRate float64 `json:"cropCancelRate"`
	AnimalSaleRate float64 `json:"animalSaleRate"`
}

type CoinPack struct {
	Coins    int64 `json:"coins"`
	Diamonds int64 `json:"diamonds"`
}

type Requirement struct {
	Items    []string `json:"items"`
	Quantity int64    `json:"quantity"`
}

type Gate struct {
	Key          string        `json:"key"`
	Mode         string        `json:"mode"`
	Requirements []Requirement `json:"requirements"`
}

type Field struct {
	ID                int   `json:"id"`
	InitiallyUnlocked bool  `json:"initiallyUnlocked"`
	InitialLevel      int   `json:"initialLevel"`
	Price             int64 `json:"price"`
	RequiredLevel     int64 `json:"requiredLevel"`
}

type Item struct {
	Key       string `json:"key"`
	Tab       string `json:"tab"`
	SellPrice int64  `json:"sellPrice"`
}

type Crop struct {
	ID            int     `json:"id"`
	Item          string  `json:"item"`
	Group         string  `json:"group"`
	Price         int64   `json:"price"`
	Duration      Seconds `json:"duration"`
	Yields        []int64 `json:"yields"`
	HarvestXP     int64   `json:"harvestXP"`
	RequiredLevel int64   `json:"requiredLevel"`
}

type Recipe struct {
	ID            int          `json:"id"`
	Key           string       `json:"key"`
	Machine       int          `json:"machine"`
	Duration      Seconds      `json:"duration"`
	Inputs        []ItemAmount `json:"inputs"`
	Outputs       []ItemAmount `json:"outputs"`
	XP            int64        `json:"xp"`
	RequiredLevel int64        `json:"requiredLevel"`
	Unlock        string       `json:"unlock"`
}

type Slot struct {
	Price         int64 `json:"price"`
	RequiredLevel int64 `json:"requiredLevel"`
}

type Animal struct {
	Key              string  `json:"key"`
	Feed             string  `json:"feed"`
	Output           string  `json:"output"`
	Quantity         int64   `json:"quantity"`
	Duration         Seconds `json:"duration"`
	Price            int64   `json:"price"`
	XP               int64   `json:"xp"`
	Slots            []Slot  `json:"slots"`
	MaxPens          int     `json:"maxPens"`
	MaxCapacity      int     `json:"maxCapacity"`
	StartingCapacity int     `json:"startingCapacity"`
	StartingAnimals  int     `json:"startingAnimals"`
	FeedPerAnimal    int64   `json:"feedPerAnimal"`
}

type MachineSite struct {
	BuildingID    string `json:"buildingId"`
	Price         *int64 `json:"price"`
	RequiredLevel int64  `json:"requiredLevel"`
}

type MachineType struct {
	ID               int           `json:"id"`
	Unlock           string        `json:"unlock"`
	Sites            []MachineSite `json:"sites"`
	QueueSlots       []Slot        `json:"queueSlots"`
	MaxBuildings     int           `json:"maxBuildings"`
	MaxQueueCapacity int           `json:"maxQueueCapacity"`
	StartingCapacity int           `json:"startingCapacity"`
	TrayCapacity     int           `json:"trayCapacity"`
}

type PenSite struct {
	Plot          int    `json:"plot"`
	BuildingID    string `json:"buildingId"`
	Species       string `json:"species"`
	Ordinal       int    `json:"ordinal"`
	RequiredLevel int64  `json:"requiredLevel"`
	Starter       bool   `json:"starter"`
	Price         *int64 `json:"price"`
	Unlock        string `json:"unlock"`
}

type Catalog struct {
	Version           string           `json:"version"`
	RulesVersion      string           `json:"rulesVersion"`
	BoostSeconds      Seconds          `json:"boostSeconds"`
	StartingWallet    Wallet           `json:"startingWallet"`
	StartingInventory map[string]int64 `json:"startingInventory"`
	ShowWelcome       bool             `json:"showWelcome"`
	RescueEnabled     bool             `json:"rescueEnabled"`
	RequireFeedMill   bool             `json:"requireFeedMill"`
	Experience        Experience       `json:"experience"`
	Refunds           Refunds          `json:"refunds"`
	CoinPacks         []CoinPack       `json:"coinPacks"`
	KenPerDiamond     int64            `json:"kenPerDiamond"`
	InitialMachines   []int            `json:"initialMachines"`
	Gates             []Gate           `json:"gates"`
	Fields            []Field          `json:"fields"`
	Items             []Item           `json:"items"`
	Crops             []Crop           `json:"crops"`
	Recipes           []Recipe         `json:"recipes"`
	Animals           []Animal         `json:"animals"`
	Machines          []MachineType    `json:"machines"`
	Pens              []PenSite        `json:"pens"`
	Layout            Layout           `json:"layout"`
}

func (s Seconds) MarshalJSON() ([]byte, error) {
	return json.Marshal(float64(s) / 1000)
}

func (s *Seconds) UnmarshalJSON(data []byte) error {
	var value float64
	if err := json.Unmarshal(data, &value); err != nil {
		return err
	}
	*s = Seconds(math.Round(value * 1000))
	return nil
}

func LoadCatalog() (*Catalog, error) {
	var c Catalog
	if err := json.Unmarshal(catalogJSON, &c); err != nil {
		return nil, fmt.Errorf("decode farm catalog: %w", err)
	}
	return &c, nil
}

func find[T any](list []T, match func(*T) bool) *T {
	for i := range list {
		if match(&list[i]) {
			return &list[i]
		}
	}
	return nil
}

func (c *Catalog) crop(id int) *Crop {
	return find(c.Crops, func(f *Crop) bool { return f.ID == id })
}

func (c *Catalog) recipe(id int) *Recipe {
	return find(c.Recipes, func(r *Recipe) bool { return r.ID == id })
}

func (c *Catalog) item(key string) *Item {
	return find(c.Items, func(i *Item) bool { return i.Key == key })
}

func (c *Catalog) animal(key string) *Animal {
	return find(c.Animals, func(a *Animal) bool { return a.Key == key })
}

func (c *Catalog) machine(id int) *MachineType {
	return find(c.Machines, func(m *MachineType) bool { return m.ID == id })
}

func (c *Catalog) pen(plot int) *PenSite {
	return find(c.Pens, func(p *PenSite) bool { return p.Plot == plot })
}

func (c *Catalog) field(id int) *Field {
	return find(c.Fields, func(f *Field) bool { return f.ID == id })
}

func (c *Catalog) gate(key string) *Gate {
	return find(c.Gates, func(g *Gate) bool { return g.Key == key })
}

func (c Curve) toNext(level int64) int64 {
	over := max(0, level-c.QuadraticAfterLevel)
	return c.BaseXP + c.LinearXP*(max(1, level)-1) + c.QuadraticXP*over*over
}

func (c *Catalog) Level(xp int64) int64 {
	curve := c.Experience.Curve
	level, left := int64(1), max(0, xp)
	for level < curve.MaxLevel && left >= curve.toNext(level) {
		left -= curve.toNext(level)
		level++
	}
	return level
}

func (c *Catalog) LevelThresholds() []int64 {
	curve := c.Experience.Curve
	thresholds := make([]int64, 0, max(0, curve.MaxLevel-1))
	var total int64
	for level := int64(1); level < curve.MaxLevel; level++ {
		total += curve.toNext(level)
		thresholds = append(thresholds, total)
	}
	return thresholds
}

func (c *Catalog) boostGems(left Seconds) int64 {
	if left <= 0 {
		return 0
	}
	return int64((left + c.BoostSeconds - 1) / c.BoostSeconds)
}
