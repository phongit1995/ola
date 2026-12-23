package farm

import (
	"cmp"
	"math"
	"slices"
)

const rescueCrop = 1

func (f *Farm) gainXP(xp int64) {
	s := f.State
	before := f.Level()
	s.XP += xp
	level, paid := f.Level(), max(s.RewardedLevel, before)
	reward := f.catalog.Experience.LevelUpDiamonds
	if level > before && level > paid && reward > 0 {
		s.Diamonds += (level - paid) * reward
		s.RewardedLevel = level
	}
}

func (f *Farm) pay(coins int64) error {
	if f.State.Coins < coins {
		return errNeedCoins
	}
	f.State.Coins -= coins
	return nil
}

func (f *Farm) payGems(gems int64, limit *int64) error {
	if limit != nil && gems > *limit {
		return errPriceChanged
	}
	if f.State.Diamonds < gems {
		return errNeedGems
	}
	f.State.Diamonds -= gems
	return nil
}

func (f *Farm) requireLevel(level int64) error {
	if f.Level() < level {
		return errNeedLevel
	}
	return nil
}

func (f *Farm) requireGate(key string) error {
	if key == "" {
		return nil
	}
	gate := f.catalog.gate(key)
	if gate == nil {
		return errLocked
	}
	met := 0
	for _, r := range gate.Requirements {
		var total int64
		for _, item := range r.Items {
			total += f.State.Produced[item]
		}
		if total >= r.Quantity || (r.Quantity == 1 && f.milestone(r.Items)) {
			met++
		}
	}
	if met == len(gate.Requirements) || (gate.Mode == "any" && met > 0) {
		return nil
	}
	return errLocked
}

func (f *Farm) milestone(items []string) bool {
	h := f.State.Husbandry
	switch {
	case len(items) == 2 && slices.Contains(items, "farm40:chicken-feed") && slices.Contains(items, "farm40:cow-feed"):
		return h.FeedReceived
	case len(items) != 1:
		return false
	}
	switch items[0] {
	case "farm40:egg":
		return h.EggsCollected
	case "raw:7":
		return h.MilkCollected
	case "town:burger":
		return h.BurgerCollected
	}
	return false
}

func (f *Farm) add(items []ItemAmount) {
	for _, i := range items {
		f.State.Inventory[i.Key] += i.Quantity
	}
}

func (f *Farm) canAdd(items []ItemAmount) error {
	for _, i := range items {
		if f.State.Inventory[i.Key]+i.Quantity > maxSafeInteger {
			return errStockLimit
		}
	}
	return nil
}

func (f *Farm) has(items []ItemAmount) bool {
	return !slices.ContainsFunc(items, func(i ItemAmount) bool { return f.State.Inventory[i.Key] < i.Quantity })
}

func (f *Farm) recordCollected(items []ItemAmount) {
	h := &f.State.Husbandry
	for _, i := range items {
		f.State.Produced[i.Key] += i.Quantity
		switch i.Key {
		case "farm40:tortilla":
			f.State.Guide.CollectedTortilla = true
		case "farm40:chicken-feed", "farm40:cow-feed":
			h.FeedReceived = true
		case "farm40:egg":
			h.EggsCollected = true
		case "raw:7":
			h.MilkCollected = true
		case "town:burger":
			h.BurgerCollected = true
		}
	}
}

func (f *Farm) ripe(p *Plot) bool {
	return p.Crop != nil && p.Ready <= f.State.Time
}

func (p *Plot) clear() {
	p.Crop, p.Snapshot, p.Started, p.Ready, p.Boosted = nil, nil, 0, 0, false
}

func (f *Farm) activePlot(p *Plot) bool {
	return p.Group == groupCrop || f.catalog.pen(p.ID) != nil
}

func (f *Farm) plant(id, cropID int, rescue bool) error {
	p, crop := f.plot(id), f.catalog.crop(cropID)
	if p == nil || crop == nil || !f.activePlot(p) || !p.Unlocked || p.Crop != nil || p.Residents != nil || p.Group != crop.Group || p.Level < 1 || p.Level > len(crop.Yields) {
		return errWrongPlot
	}
	if err := f.requireLevel(crop.RequiredLevel); err != nil {
		return err
	}
	snapshot := CropSnapshot{
		Output:   ItemAmount{Key: crop.Item, Quantity: crop.Yields[p.Level-1]},
		Duration: crop.Duration,
		Rescue:   rescue,
	}
	xp := int64(0)
	if !rescue {
		snapshot.HarvestXP = crop.HarvestXP
		snapshot.PaidCoins = crop.Price
		snapshot.RefundCoins = int64(math.Floor(float64(crop.Price) * f.catalog.Refunds.CropCancelRate))
		xp = f.catalog.Experience.PlantingXP
	}
	if err := f.pay(snapshot.PaidCoins); err != nil {
		return err
	}
	p.Crop, p.Snapshot, p.Boosted = &crop.ID, &snapshot, false
	p.Started, p.Ready = f.State.Time, f.State.Time+crop.Duration
	f.State.Planted[crop.Item]++
	f.gainXP(xp)
	if crop.ID > 9 {
		f.State.Guide.PlantedNew = true
	}
	return nil
}

func (f *Farm) rescue() error {
	s := f.State
	cheapest := int64(math.MaxInt64)
	for _, crop := range f.catalog.Crops {
		if crop.Group == groupCrop && f.Level() >= crop.RequiredLevel {
			cheapest = min(cheapest, crop.Price)
		}
	}
	if !f.catalog.RescueEnabled || s.Coins >= cheapest {
		return errRescueUnavailable
	}
	for _, quantity := range s.Inventory {
		if quantity != 0 {
			return errRescueUnavailable
		}
	}
	var free *Plot
	for i := range s.Plots {
		p := &s.Plots[i]
		if p.Crop != nil || (p.Residents != nil && slices.ContainsFunc(p.Residents.Animals, func(a Resident) bool { return a.Job != nil })) {
			return errRescueUnavailable
		}
		if free == nil && p.Group == groupCrop && p.Unlocked {
			free = p
		}
	}
	if free == nil || slices.ContainsFunc(s.Machines, func(m Machine) bool { return m.Job != nil || len(m.Waiting) > 0 || len(m.Tray) > 0 }) {
		return errRescueUnavailable
	}
	return f.plant(free.ID, rescueCrop, true)
}

func (f *Farm) boost(id int, limit *int64) error {
	p := f.plot(id)
	if p == nil || p.Crop == nil || f.ripe(p) {
		return errBoostNotNeeded
	}
	if err := f.payGems(f.catalog.boostGems(p.Ready-f.State.Time), limit); err != nil {
		return err
	}
	p.Ready, p.Boosted = f.State.Time, true
	return nil
}

func (f *Farm) cancel(id int) error {
	p := f.plot(id)
	if p == nil || p.Crop == nil || f.ripe(p) {
		return errPickGrowing
	}
	f.State.Coins += p.Snapshot.RefundCoins
	p.clear()
	return nil
}

func (f *Farm) harvest(id int) error {
	p := f.plot(id)
	if p == nil || !f.ripe(p) {
		return errGrowing
	}
	crop, output := *p.Crop, []ItemAmount{p.Snapshot.Output}
	if err := f.canAdd(output); err != nil {
		return err
	}
	f.add(output)
	f.State.Harvested += p.Snapshot.Output.Quantity
	f.gainXP(p.Snapshot.HarvestXP)
	f.recordCollected(output)
	if crop > 9 {
		f.State.Guide.HarvestedNew = true
	}
	p.clear()
	return nil
}

func (f *Farm) nextLockedField() *Plot {
	var next *Plot
	order := func(p *Plot) int {
		if p.Cell == nil {
			return 1000
		}
		return *p.Cell
	}
	for i := range f.State.Plots {
		p := &f.State.Plots[i]
		if p.Group != groupCrop || p.Unlocked {
			continue
		}
		if next == nil || cmp.Or(cmp.Compare(order(p), order(next)), cmp.Compare(p.ID, next.ID)) < 0 {
			next = p
		}
	}
	return next
}

func (f *Farm) improve(id int) error {
	p, field := f.plot(id), f.catalog.field(id)
	if p == nil || field == nil || p.Group != groupCrop || p.Unlocked {
		return errField
	}
	if f.nextLockedField().ID != id {
		return errEarlierFirst
	}
	if err := f.requireLevel(field.RequiredLevel); err != nil {
		return err
	}
	if err := f.pay(field.Price); err != nil {
		return err
	}
	p.Unlocked = true
	f.gainXP(f.catalog.Experience.BuildXP.Field)
	return nil
}

func (f *Farm) sellItem(key string, quantity int64) error {
	s, item := f.State, f.catalog.item(key)
	if item == nil || quantity <= 0 || s.Inventory[key] < quantity {
		return errSellShort
	}
	coins, unit := item.SellPrice*quantity, f.catalog.Experience.SaleCoinsPerXP
	xp := (s.Earned+coins)/unit - s.Earned/unit
	s.Inventory[key] -= quantity
	s.Coins += coins
	s.Earned += coins
	f.gainXP(xp)
	s.Sold += quantity
	if item.Tab == tabGoods {
		s.SoldProducts[key] += quantity
	}
	if key == "farm40:tortilla" {
		s.Guide.SoldTortilla = true
	}
	return nil
}

func (f *Farm) buyCoins(pack int) error {
	if pack < 0 || pack >= len(f.catalog.CoinPacks) {
		return errCoinPack
	}
	p := f.catalog.CoinPacks[pack]
	if err := f.payGems(p.Diamonds, nil); err != nil {
		return err
	}
	f.State.Coins += p.Coins
	return nil
}
