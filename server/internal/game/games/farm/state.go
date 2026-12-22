package farm

import (
	"encoding/json"
	"errors"
	"fmt"
)

const (
	stateVersion  = 7
	layoutVersion = 6
	profileSimple = "simple-1"
)

type CropSnapshot struct {
	Output      ItemAmount `json:"output"`
	HarvestXP   int64      `json:"harvestXP"`
	PaidCoins   int64      `json:"paidCoins"`
	RefundCoins int64      `json:"refundCoins"`
	Duration    Seconds    `json:"duration"`
	Rescue      bool       `json:"rescue"`
}

type AnimalJob struct {
	Started Seconds    `json:"started"`
	Ready   Seconds    `json:"ready"`
	Output  ItemAmount `json:"output"`
	XP      int64      `json:"xp"`
}

type Resident struct {
	ID   int64      `json:"id"`
	Slot int        `json:"slot"`
	Job  *AnimalJob `json:"job"`
}

type Pen struct {
	Species  string     `json:"species"`
	Capacity int        `json:"capacity"`
	Animals  []Resident `json:"animals"`
}

type Plot struct {
	ID        int           `json:"id"`
	Cell      *int          `json:"cell"`
	Group     string        `json:"group"`
	Unlocked  bool          `json:"unlocked"`
	Level     int           `json:"level"`
	Crop      *int          `json:"crop"`
	Started   Seconds       `json:"started"`
	Ready     Seconds       `json:"ready"`
	Boosted   bool          `json:"boosted"`
	Snapshot  *CropSnapshot `json:"snapshot"`
	Residents *Pen          `json:"residents"`
}

type Job struct {
	ID        int64        `json:"id"`
	Product   int          `json:"product"`
	RecipeKey string       `json:"recipeKey"`
	Started   Seconds      `json:"started"`
	Ready     Seconds      `json:"ready"`
	Duration  Seconds      `json:"duration"`
	Inputs    []ItemAmount `json:"inputs"`
	Outputs   []ItemAmount `json:"outputs"`
	XP        int64        `json:"xp"`
}

type Batch struct {
	ID      int64        `json:"id"`
	Product int          `json:"product"`
	Outputs []ItemAmount `json:"outputs"`
	XP      int64        `json:"xp"`
}

type Machine struct {
	ID         int     `json:"id"`
	Type       int     `json:"type"`
	Capacity   int     `json:"capacity"`
	Job        *Job    `json:"job"`
	Waiting    []Job   `json:"waiting"`
	Tray       []Batch `json:"tray"`
	BuildingID string  `json:"buildingId"`
}

type BuildingLayout struct {
	Version   int              `json:"version"`
	Positions map[string]Point `json:"positions"`
}

type Husbandry struct {
	Version         int  `json:"version"`
	FeedReceived    bool `json:"feedReceived"`
	EggsCollected   bool `json:"eggsCollected"`
	MilkCollected   bool `json:"milkCollected"`
	BurgerCollected bool `json:"burgerCollected"`
}

type Guide struct {
	PlantedNew        bool `json:"plantedNew"`
	HarvestedNew      bool `json:"harvestedNew"`
	CookedTortilla    bool `json:"cookedTortilla"`
	CollectedTortilla bool `json:"collectedTortilla"`
	SoldTortilla      bool `json:"soldTortilla"`
}

type State struct {
	Version        int              `json:"version"`
	BuildingLayout BuildingLayout   `json:"buildingLayout"`
	ContentProfile string           `json:"contentProfile"`
	GuideDismissed bool             `json:"guideDismissed"`
	Husbandry      Husbandry        `json:"husbandry"`
	RulesVersion   string           `json:"rulesVersion"`
	Mode           string           `json:"mode"`
	Coins          int64            `json:"coins"`
	Diamonds       int64            `json:"diamonds"`
	XP             int64            `json:"xp"`
	RewardedLevel  int64            `json:"rewardedLevel,omitempty"`
	Time           Seconds          `json:"time"`
	Earned         int64            `json:"earned"`
	Harvested      int64            `json:"harvested"`
	Sold           int64            `json:"sold"`
	Planted        map[string]int64 `json:"planted"`
	Produced       map[string]int64 `json:"produced"`
	SoldProducts   map[string]int64 `json:"soldProducts"`
	Inventory      map[string]int64 `json:"inventory"`
	Plots          []Plot           `json:"plots"`
	Machines       []Machine        `json:"machines"`
	NextID         int64            `json:"nextId"`
	Guide          Guide            `json:"guide"`
}

type Farm struct {
	State   *State
	catalog *Catalog
}

func New(c *Catalog) *Farm {
	s := &State{
		Version:        stateVersion,
		BuildingLayout: BuildingLayout{Version: layoutVersion, Positions: map[string]Point{}},
		ContentProfile: profileSimple,
		GuideDismissed: !c.ShowWelcome,
		Husbandry:      Husbandry{Version: 1},
		RulesVersion:   c.RulesVersion,
		Mode:           "free",
		Coins:          c.StartingWallet.Coins,
		Diamonds:       c.StartingWallet.Diamonds,
		XP:             c.StartingWallet.XP,
		Planted:        map[string]int64{},
		Produced:       map[string]int64{},
		SoldProducts:   map[string]int64{},
		Inventory:      map[string]int64{},
		Machines:       []Machine{},
		NextID:         1,
	}
	for key, quantity := range c.StartingInventory {
		s.Inventory[key] = quantity
	}
	for id := range basePlotCount {
		plot := Plot{ID: id, Group: groupCrop, Level: 1}
		if id < mappedPlotCount {
			cell := id
			plot.Cell = &cell
		}
		switch {
		case id >= 12 && id < 18:
			plot.Group = groupPen
		case id >= 18 && id < mappedPlotCount:
			plot.Group = groupPond
		default:
			plot.Unlocked = true
			if field := c.field(id); field != nil {
				plot.Unlocked, plot.Level = field.InitiallyUnlocked, field.InitialLevel
			}
		}
		s.Plots = append(s.Plots, plot)
	}
	f := &Farm{State: s, catalog: c}
	f.addMissingPens()
	for i := range s.Plots {
		site := c.pen(s.Plots[i].ID)
		if site == nil || !site.Starter {
			continue
		}
		animal := c.animal(site.Species)
		s.Plots[i].Unlocked = true
		s.Plots[i].Residents = &Pen{Species: site.Species, Capacity: animal.StartingCapacity, Animals: f.newAnimals(animal.StartingAnimals)}
	}
	for id, kind := range c.InitialMachines {
		m := c.machine(kind)
		s.Machines = append(s.Machines, Machine{ID: id, Type: kind, Capacity: m.StartingCapacity, Waiting: []Job{}, Tray: []Batch{}, BuildingID: m.Sites[0].BuildingID})
	}
	return f
}

func Restarted(c *Catalog, previous *State) *Farm {
	f := New(c)
	f.State.Diamonds = previous.Diamonds
	f.State.RewardedLevel = max(previous.RewardedLevel, c.Level(previous.XP))
	return f
}

func Load(c *Catalog, data []byte) (*Farm, error) {
	var s State
	if err := json.Unmarshal(data, &s); err != nil {
		return nil, fmt.Errorf("decode farm state: %w", err)
	}
	if s.Version != stateVersion || s.ContentProfile != profileSimple || len(s.Plots) < basePlotCount {
		return nil, fmt.Errorf("unsupported farm state version %d", s.Version)
	}
	f := &Farm{State: &s, catalog: c}
	for _, record := range []*map[string]int64{&s.Planted, &s.Produced, &s.SoldProducts, &s.Inventory} {
		if *record == nil {
			*record = map[string]int64{}
		}
	}
	if s.BuildingLayout.Positions == nil {
		s.BuildingLayout.Positions = map[string]Point{}
	}
	if err := f.checkContent(); err != nil {
		return nil, err
	}
	s.RulesVersion = c.RulesVersion
	f.addMissingPens()
	return f, nil
}

func (f *Farm) checkContent() error {
	for _, m := range f.State.Machines {
		if f.catalog.machine(m.Type) == nil {
			return fmt.Errorf("farm owns machine type %d that is no longer in the catalog", m.Type)
		}
	}
	for _, p := range f.State.Plots {
		if p.Residents != nil && f.catalog.animal(p.Residents.Species) == nil {
			return fmt.Errorf("farm owns animals %q that are no longer in the catalog", p.Residents.Species)
		}
	}
	return nil
}

func (f *Farm) RepairLayout() {
	c, s := f.catalog, f.State
	for id := range s.BuildingLayout.Positions {
		if c.Layout.building(id) == nil {
			delete(s.BuildingLayout.Positions, id)
		}
	}
	if c.Layout.valid(s.BuildingLayout, f.built) {
		return
	}
	if layout, ok := c.Layout.repaired(s.BuildingLayout, f.built); ok {
		s.BuildingLayout = layout
		return
	}
	s.BuildingLayout.Positions = map[string]Point{}
}

func (f *Farm) addMissingPens() {
	for _, site := range f.catalog.Pens {
		if site.Plot >= basePlotCount && f.plot(site.Plot) == nil {
			f.State.Plots = append(f.State.Plots, Plot{ID: site.Plot, Group: groupPen, Level: 1})
		}
	}
}

func (f *Farm) newAnimals(count int) []Resident {
	animals := make([]Resident, 0, count)
	for slot := range count {
		animals = append(animals, Resident{ID: f.allocate(), Slot: slot})
	}
	return animals
}

func (f *Farm) allocate() int64 {
	id := f.State.NextID
	f.State.NextID++
	return id
}

func (f *Farm) plot(id int) *Plot {
	return find(f.State.Plots, func(p *Plot) bool { return p.ID == id })
}

func (f *Farm) machine(id int) *Machine {
	return find(f.State.Machines, func(m *Machine) bool { return m.ID == id })
}

func (f *Farm) Level() int64 {
	return f.catalog.Level(f.State.XP)
}

func (f *Farm) Clone() (*Farm, error) {
	data, err := json.Marshal(f.State)
	if err != nil {
		return nil, err
	}
	var s State
	if err := json.Unmarshal(data, &s); err != nil {
		return nil, err
	}
	return &Farm{State: &s, catalog: f.catalog}, nil
}

func (f *Farm) Check() error {
	s := f.State
	if min(s.Coins, s.Diamonds, s.XP, s.Earned, s.Harvested, s.Sold) < 0 || s.NextID < 1 {
		return errors.New("farm totals must not be negative")
	}
	if max(s.Coins, s.Diamonds, s.XP, s.Earned, s.Harvested, s.Sold, s.NextID) > maxSafeInteger {
		return errors.New("farm totals exceed the supported range")
	}
	for _, record := range []map[string]int64{s.Inventory, s.Planted, s.Produced, s.SoldProducts} {
		for key, quantity := range record {
			if quantity < 0 || quantity > maxSafeInteger {
				return fmt.Errorf("farm quantity of %q is out of range", key)
			}
		}
	}
	return nil
}
