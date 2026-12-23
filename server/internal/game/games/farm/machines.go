package farm

import "slices"

func (f *Farm) canQueue(m *Machine) bool {
	used := len(m.Waiting)
	if m.Job != nil {
		used++
	}
	return used < m.Capacity
}

func (f *Farm) startNext(m *Machine, at Seconds) {
	if m.Job != nil || len(m.Waiting) == 0 || len(m.Tray) >= f.catalog.machine(m.Type).TrayCapacity {
		return
	}
	job := m.Waiting[0]
	m.Waiting = slices.Delete(m.Waiting, 0, 1)
	job.Started, job.Ready = at, at+job.Duration
	m.Job = &job
}

func (f *Farm) advanceMachines() {
	now := f.State.Time
	for i := range f.State.Machines {
		m := &f.State.Machines[i]
		capacity := f.catalog.machine(m.Type).TrayCapacity
		f.startNext(m, now)
		for m.Job != nil && m.Job.Ready <= now && len(m.Tray) < capacity {
			finished := m.Job.Ready
			m.Tray = append(m.Tray, m.Job.batch())
			m.Job = nil
			f.startNext(m, finished)
		}
	}
}

func (j *Job) batch() Batch {
	return Batch{ID: j.ID, Product: j.Product, Outputs: j.Outputs, XP: j.XP}
}

func (f *Farm) Advance(elapsed Seconds) {
	if elapsed > 0 {
		f.State.Time += elapsed
	}
	f.advanceMachines()
}

func (f *Farm) produce(recipeID int, machineID *int) error {
	recipe := f.catalog.recipe(recipeID)
	if recipe == nil {
		return errRecipe
	}
	if err := f.requireLevel(recipe.RequiredLevel); err != nil {
		return err
	}
	if err := f.requireGate(recipe.Unlock); err != nil {
		return err
	}
	m := find(f.State.Machines, func(m *Machine) bool {
		return m.Type == recipe.Machine && f.canQueue(m) && (machineID == nil || m.ID == *machineID)
	})
	if m == nil {
		return errQueueFull
	}
	if !f.has(recipe.Inputs) {
		return errNeedInputs
	}
	job := Job{
		ID:        f.allocate(),
		Product:   recipe.ID,
		RecipeKey: recipe.Key,
		Started:   f.State.Time,
		Ready:     f.State.Time + recipe.Duration,
		Duration:  recipe.Duration,
		Inputs:    slices.Clone(recipe.Inputs),
		Outputs:   slices.Clone(recipe.Outputs),
		XP:        recipe.XP,
	}
	for _, i := range recipe.Inputs {
		f.State.Inventory[i.Key] -= i.Quantity
	}
	m.Waiting = append(m.Waiting, job)
	f.startNext(m, f.State.Time)
	if slices.ContainsFunc(recipe.Outputs, func(o ItemAmount) bool { return o.Key == "farm40:tortilla" }) {
		f.State.Guide.CookedTortilla = true
	}
	return nil
}

func (f *Farm) collectBatches(m *Machine, batches []Batch) error {
	var outputs []ItemAmount
	xp := int64(0)
	for _, b := range batches {
		outputs = append(outputs, b.Outputs...)
		xp += b.XP
	}
	if err := f.canAdd(outputs); err != nil {
		return err
	}
	f.add(outputs)
	f.gainXP(xp)
	f.recordCollected(outputs)
	return nil
}

func (f *Farm) collect(id int, batchID *int64) error {
	m := f.machine(id)
	if m == nil {
		return errTrayEmpty
	}
	at := slices.IndexFunc(m.Tray, func(b Batch) bool { return batchID == nil || b.ID == *batchID })
	if at < 0 {
		return errTrayEmpty
	}
	if err := f.collectBatches(m, m.Tray[at:at+1]); err != nil {
		return err
	}
	m.Tray = slices.Delete(m.Tray, at, at+1)
	f.startNext(m, f.State.Time)
	return nil
}

func (f *Farm) collectAll(id int) error {
	m := f.machine(id)
	if m == nil || len(m.Tray) == 0 {
		return errTrayEmpty
	}
	if err := f.collectBatches(m, m.Tray); err != nil {
		return err
	}
	m.Tray = []Batch{}
	f.startNext(m, f.State.Time)
	return nil
}

func (f *Farm) boostMachine(id int, jobID *int64, limit *int64) error {
	m := f.machine(id)
	if m == nil || (jobID == nil && m.Job == nil) {
		return errNoJob
	}
	if m.Job != nil && (jobID == nil || m.Job.ID == *jobID) {
		if m.Job.Ready <= f.State.Time {
			return errNoJob
		}
		if err := f.payGems(f.catalog.boostGems(m.Job.Ready-f.State.Time), limit); err != nil {
			return err
		}
		m.Job.Ready = f.State.Time
		f.advanceMachines()
		return nil
	}
	at := slices.IndexFunc(m.Waiting, func(j Job) bool { return j.ID == *jobID })
	if at < 0 {
		return errNoJob
	}
	reserved := len(m.Tray)
	if m.Job != nil {
		reserved++
	}
	if reserved >= f.catalog.machine(m.Type).TrayCapacity {
		return errTrayFull
	}
	if err := f.payGems(f.catalog.boostGems(m.Waiting[at].Duration), limit); err != nil {
		return err
	}
	m.Tray = append(m.Tray, m.Waiting[at].batch())
	m.Waiting = slices.Delete(m.Waiting, at, at+1)
	return nil
}

func (f *Farm) cancelQueued(id int, jobID *int64) error {
	m := f.machine(id)
	if m == nil || jobID == nil {
		return errQueuedOnly
	}
	at := slices.IndexFunc(m.Waiting, func(j Job) bool { return j.ID == *jobID })
	if at < 0 {
		return errQueuedOnly
	}
	if err := f.canAdd(m.Waiting[at].Inputs); err != nil {
		return err
	}
	f.add(m.Waiting[at].Inputs)
	m.Waiting = slices.Delete(m.Waiting, at, at+1)
	return nil
}

func (f *Farm) expandQueue(id int, expected *int) error {
	m := f.machine(id)
	if m == nil {
		return errQueueMax
	}
	kind := f.catalog.machine(m.Type)
	if m.Capacity >= kind.MaxQueueCapacity || m.Capacity > len(kind.QueueSlots) {
		return errQueueMax
	}
	if expected != nil && *expected != m.Capacity {
		return errSlotNotNext
	}
	slot := kind.QueueSlots[m.Capacity-1]
	if err := f.requireLevel(slot.RequiredLevel); err != nil {
		return err
	}
	if err := f.pay(slot.Price); err != nil {
		return err
	}
	m.Capacity++
	f.gainXP(f.catalog.Experience.BuildXP.QueueSlot)
	return nil
}

func (f *Farm) buyMachine(kindID int, expected *string) error {
	kind := f.catalog.machine(kindID)
	if kind == nil {
		return errMachine
	}
	count, id := 0, 0
	for _, m := range f.State.Machines {
		id = max(id, m.ID+1)
		if m.Type == kindID {
			count++
		}
	}
	if count >= kind.MaxBuildings {
		return errBuildLimit
	}
	if count >= len(kind.Sites) || kind.Sites[count].Price == nil {
		return errMachineSite
	}
	site := kind.Sites[count]
	if err := f.requireGate(kind.Unlock); err != nil {
		return err
	}
	if err := f.requireLevel(site.RequiredLevel); err != nil {
		return err
	}
	if f.State.Coins < *site.Price {
		return errNeedCoins
	}
	if expected != nil && *expected != site.BuildingID {
		return errNotNext
	}
	layout, ok := f.purchaseLayout(site.BuildingID)
	if !ok {
		return errMachineRoom
	}
	f.State.BuildingLayout = layout
	f.State.Coins -= *site.Price
	f.State.Machines = append(f.State.Machines, Machine{ID: id, Type: kindID, Capacity: kind.StartingCapacity, Waiting: []Job{}, Tray: []Batch{}, BuildingID: site.BuildingID})
	f.gainXP(f.catalog.Experience.BuildXP.Machine)
	return nil
}
