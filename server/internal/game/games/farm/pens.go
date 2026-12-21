package farm

import (
	"math"
	"slices"
)

func (f *Farm) feedMillReady() bool {
	return !f.catalog.RequireFeedMill || slices.ContainsFunc(f.State.Machines, func(m Machine) bool { return m.Type == feedMillType })
}

func (f *Farm) pen(id int) (*Pen, *Animal) {
	p := f.plot(id)
	if p == nil || p.Residents == nil || f.catalog.pen(id) == nil {
		return nil, nil
	}
	return p.Residents, f.catalog.animal(p.Residents.Species)
}

func (p *Pen) slotTaken(slot int) bool {
	return slices.ContainsFunc(p.Animals, func(a Resident) bool { return a.Slot == slot })
}

func (p *Pen) animal(id int64) *Resident {
	return find(p.Animals, func(a *Resident) bool { return a.ID == id })
}

func (f *Farm) buyPen(id int) error {
	p, site := f.plot(id), f.catalog.pen(id)
	if p == nil || site == nil || site.Price == nil || p.Unlocked || p.Residents != nil {
		return errPenSite
	}
	animal := f.catalog.animal(site.Species)
	owned := 0
	for i := range f.State.Plots {
		if pen := f.State.Plots[i].Residents; pen != nil && pen.Species == site.Species {
			owned++
		}
	}
	if site.Ordinal > animal.MaxPens || owned >= animal.MaxPens {
		return errBuildLimit
	}
	if err := f.requireGate(site.Unlock); err != nil {
		return err
	}
	for _, other := range f.catalog.Pens {
		if other.Species == site.Species && other.Ordinal < site.Ordinal {
			if plot := f.plot(other.Plot); plot == nil || plot.Residents == nil {
				return errEarlierFirst
			}
		}
	}
	if err := f.requireLevel(site.RequiredLevel); err != nil {
		return err
	}
	if !f.feedMillReady() {
		return errFeedMillFirst
	}
	price := *site.Price + int64(animal.StartingAnimals)*animal.Price
	if f.State.Coins < price {
		return errNeedCoins
	}
	layout, ok := f.purchaseLayout(site.BuildingID)
	if !ok {
		return errPenRoom
	}
	f.State.BuildingLayout = layout
	f.State.Coins -= price
	p.Unlocked = true
	p.Residents = &Pen{Species: site.Species, Capacity: animal.StartingCapacity, Animals: f.newAnimals(animal.StartingAnimals)}
	f.gainXP(f.catalog.Experience.BuildXP.Pen)
	return nil
}

func (f *Farm) buyAnimal(id int, expected *int) error {
	pen, animal := f.pen(id)
	if pen == nil || animal == nil || len(pen.Animals) >= pen.Capacity {
		return errPenFull
	}
	slot := 0
	if expected != nil {
		slot = *expected
	} else {
		for pen.slotTaken(slot) {
			slot++
		}
	}
	if slot < 0 || slot >= pen.Capacity || pen.slotTaken(slot) {
		return errPenSlot
	}
	if !f.feedMillReady() {
		return errFeedMillFirst
	}
	if err := f.pay(animal.Price); err != nil {
		return err
	}
	pen.Animals = append(pen.Animals, Resident{ID: f.allocate(), Slot: slot})
	return nil
}

func (f *Farm) expandPen(id int, expected *int) error {
	pen, animal := f.pen(id)
	if pen == nil || animal == nil || pen.Capacity >= animal.MaxCapacity || pen.Capacity > len(animal.Slots) {
		return errPenFull
	}
	if expected != nil && *expected != pen.Capacity {
		return errSlotNotNext
	}
	slot := animal.Slots[pen.Capacity-1]
	if err := f.requireLevel(slot.RequiredLevel); err != nil {
		return err
	}
	if !f.feedMillReady() {
		return errFeedMillFirst
	}
	if err := f.pay(slot.Price + animal.Price); err != nil {
		return err
	}
	pen.Animals = append(pen.Animals, Resident{ID: f.allocate(), Slot: pen.Capacity})
	pen.Capacity++
	f.gainXP(f.catalog.Experience.BuildXP.PenSlot)
	return nil
}

func (f *Farm) sellAnimal(id int, animalID *int64) error {
	pen, kind := f.pen(id)
	if pen == nil || kind == nil || animalID == nil {
		return errHungryOnly
	}
	at := slices.IndexFunc(pen.Animals, func(a Resident) bool { return a.ID == *animalID })
	if at < 0 || pen.Animals[at].Job != nil {
		return errHungryOnly
	}
	pen.Animals = slices.Delete(pen.Animals, at, at+1)
	f.State.Coins += int64(math.Floor(float64(kind.Price) * f.catalog.Refunds.AnimalSaleRate))
	return nil
}

func (f *Farm) feedAnimals(id int, animalID *int64) error {
	pen, kind := f.pen(id)
	if pen == nil || kind == nil {
		return errNoneHungry
	}
	var hungry []*Resident
	for i := range pen.Animals {
		if a := &pen.Animals[i]; a.Job == nil && (animalID == nil || a.ID == *animalID) {
			hungry = append(hungry, a)
		}
	}
	if len(hungry) == 0 {
		return errNoneHungry
	}
	feed := int64(len(hungry)) * kind.FeedPerAnimal
	if f.State.Inventory[kind.Feed] < feed {
		return errFeedMissing
	}
	f.State.Inventory[kind.Feed] -= feed
	for _, a := range hungry {
		a.Job = &AnimalJob{
			Started: f.State.Time,
			Ready:   f.State.Time + kind.Duration,
			Output:  ItemAmount{Key: kind.Output, Quantity: kind.Quantity},
			XP:      kind.XP,
		}
	}
	return nil
}

func (f *Farm) boostAnimal(id int, animalID *int64, limit *int64) error {
	pen, _ := f.pen(id)
	if pen == nil || animalID == nil {
		return errBoostNotNeeded
	}
	a := pen.animal(*animalID)
	if a == nil || a.Job == nil || a.Job.Ready <= f.State.Time {
		return errBoostNotNeeded
	}
	if err := f.payGems(f.catalog.boostGems(a.Job.Ready-f.State.Time), limit); err != nil {
		return err
	}
	a.Job.Ready = f.State.Time
	return nil
}

func (f *Farm) collectAnimals(id int, animalID *int64) error {
	pen, _ := f.pen(id)
	if pen == nil {
		return errNothingReady
	}
	var ready []*Resident
	var outputs []ItemAmount
	xp, amount := int64(0), int64(0)
	for i := range pen.Animals {
		a := &pen.Animals[i]
		if a.Job != nil && a.Job.Ready <= f.State.Time && (animalID == nil || a.ID == *animalID) {
			ready = append(ready, a)
			outputs = append(outputs, a.Job.Output)
			xp += a.Job.XP
			amount += a.Job.Output.Quantity
		}
	}
	if len(ready) == 0 {
		return errNothingReady
	}
	if err := f.canAdd(outputs); err != nil {
		return err
	}
	f.add(outputs)
	for _, a := range ready {
		a.Job = nil
	}
	f.gainXP(xp)
	f.State.Harvested += amount
	f.recordCollected(outputs)
	return nil
}
