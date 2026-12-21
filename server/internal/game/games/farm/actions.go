package farm

type Action struct {
	Type        string  `json:"type" binding:"required,max=32" example:"plant"`
	Plot        *int    `json:"plot,omitempty"`
	Crop        *int    `json:"crop,omitempty"`
	Building    *string `json:"building,omitempty"`
	Position    *Point  `json:"position,omitempty"`
	Recipe      *int    `json:"recipe,omitempty"`
	Machine     *int    `json:"machine,omitempty"`
	Batch       *int64  `json:"batch,omitempty"`
	Job         *int64  `json:"job,omitempty"`
	MachineType *int    `json:"machineType,omitempty"`
	Item        string  `json:"item,omitempty"`
	Quantity    int64   `json:"quantity,omitempty"`
	Slot        *int    `json:"slot,omitempty"`
	Animal      *int64  `json:"animal,omitempty"`
	Pack        *int    `json:"pack,omitempty"`
	MaxDiamonds *int64  `json:"maxDiamonds,omitempty"`
}

const missingID = -1

func value(id *int) int {
	if id == nil {
		return missingID
	}
	return *id
}

func (f *Farm) Apply(a Action) error {
	plot, machine := value(a.Plot), value(a.Machine)
	switch a.Type {
	case "moveBuilding":
		if a.Building == nil {
			return errPickBuilt
		}
		return f.moveBuilding(*a.Building, a.Position)
	case "plant":
		return f.plant(plot, value(a.Crop), false)
	case "harvest":
		return f.harvest(plot)
	case "cancel":
		return f.cancel(plot)
	case "boost":
		return f.boost(plot, a.MaxDiamonds)
	case "improve":
		return f.improve(plot)
	case "rescue":
		return f.rescue()
	case "dismissGuide":
		f.State.GuideDismissed = true
		return nil
	case "produce":
		return f.produce(value(a.Recipe), a.Machine)
	case "collect":
		return f.collect(machine, a.Batch)
	case "collectAll":
		return f.collectAll(machine)
	case "cancelQueued":
		return f.cancelQueued(machine, a.Job)
	case "expandQueue":
		return f.expandQueue(machine, a.Slot)
	case "boostMachine":
		return f.boostMachine(machine, a.Job, a.MaxDiamonds)
	case "buyMachine":
		return f.buyMachine(value(a.MachineType), a.Building)
	case "sellItem":
		return f.sellItem(a.Item, a.Quantity)
	case "setPenSpecies":
		return errFixedSpecies
	case "buyAnimal":
		return f.buyAnimal(plot, a.Slot)
	case "buyPen":
		return f.buyPen(plot)
	case "expandPen":
		return f.expandPen(plot, a.Slot)
	case "sellAnimal":
		return f.sellAnimal(plot, a.Animal)
	case "feedAnimals":
		return f.feedAnimals(plot, a.Animal)
	case "boostAnimal":
		return f.boostAnimal(plot, a.Animal, a.MaxDiamonds)
	case "collectAnimals":
		return f.collectAnimals(plot, a.Animal)
	case "buyCoins":
		return f.buyCoins(value(a.Pack))
	default:
		return errUnknownAction
	}
}
