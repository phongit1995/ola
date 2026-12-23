package farm

import "testing"

func TestRepairLayoutKeepsValidMovesAndShiftsOnlyBlockedBuildings(t *testing.T) {
	f := New(testCatalog(t))
	l := &f.catalog.Layout
	var built []*Building
	for i := range l.Buildings {
		if b := &l.Buildings[i]; f.built(b) {
			built = append(built, b)
		}
	}
	if len(built) < 2 {
		t.Fatalf("a new farm needs two buildings, has %d", len(built))
	}
	moved, broken := built[0], built[1]
	var kept Point
	for _, p := range l.grid() {
		if p != moved.Position && f.moveBuilding(moved.ID, &p) == nil {
			kept = p
			break
		}
	}
	if _, ok := f.State.BuildingLayout.Positions[moved.ID]; !ok {
		t.Fatalf("%s found no free site", moved.ID)
	}
	f.State.BuildingLayout.Positions[broken.ID] = Point{X: 1e6, Y: 0}

	f.RepairLayout()

	if got := f.State.BuildingLayout.Positions[moved.ID]; got != kept {
		t.Fatalf("%s moved from %v to %v", moved.ID, kept, got)
	}
	if got := l.position(broken, f.State.BuildingLayout); got.X == 1e6 {
		t.Fatalf("%s stayed outside the farm", broken.ID)
	}
	if !l.valid(f.State.BuildingLayout, f.built) {
		t.Fatal("repaired layout still overlaps")
	}
}
