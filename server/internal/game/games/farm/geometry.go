package farm

import (
	"math"
	"slices"
	"sync"
)

const (
	kindMachine = "machine"
	kindPen     = "pen"

	positionLimit = 10000
	searchRadius  = 80
	touchMargin   = 0.001
)

type Point struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type Polygon []Point

type Bounds struct {
	Left   float64 `json:"left"`
	Right  float64 `json:"right"`
	Bottom float64 `json:"bottom"`
	Top    float64 `json:"top"`
	Shape  string  `json:"shape"`
}

type Building struct {
	ID         string    `json:"id"`
	Kind       string    `json:"kind"`
	Position   Point     `json:"position"`
	Footprints []Polygon `json:"footprints"`
}

type Obstacle struct {
	Clearance float64 `json:"clearance"`
	Polygon   Polygon `json:"polygon"`
}

type Layout struct {
	Snap          Point      `json:"snap"`
	Bounds        Bounds     `json:"bounds"`
	Buildings     []Building `json:"buildings"`
	Obstacles     []Obstacle `json:"obstacles"`
	RoadClearance float64    `json:"roadClearance"`
	Roads         []Polygon  `json:"roads"`

	choicesOnce sync.Once
	choices     []Point
}

type box struct {
	left, right, bottom, top float64
}

func (p Polygon) box() box {
	b := box{math.Inf(1), math.Inf(-1), math.Inf(1), math.Inf(-1)}
	for _, v := range p {
		b.left, b.right = min(b.left, v.X), max(b.right, v.X)
		b.bottom, b.top = min(b.bottom, v.Y), max(b.top, v.Y)
	}
	return b
}

func (b box) apart(o box, gap float64) bool {
	return b.right+gap <= o.left || o.right+gap <= b.left || b.top+gap <= o.bottom || o.top+gap <= b.bottom
}

func (p Polygon) at(o Point) Polygon {
	moved := make(Polygon, len(p))
	for i, v := range p {
		moved[i] = Point{v.X + o.X, v.Y + o.Y}
	}
	return moved
}

func span(p Polygon, nx, ny float64) (float64, float64) {
	low, high := math.Inf(1), math.Inf(-1)
	for _, v := range p {
		d := float64(v.X*nx) + float64(v.Y*ny)
		low, high = min(low, d), max(high, d)
	}
	return low, high
}

func overlaps(a, b Polygon) bool {
	if a.box().apart(b.box(), 0) {
		return false
	}
	for _, polygon := range []Polygon{a, b} {
		for i, p := range polygon {
			q := polygon[(i+1)%len(polygon)]
			nx, ny := p.Y-q.Y, q.X-p.X
			aLow, aHigh := span(a, nx, ny)
			bLow, bHigh := span(b, nx, ny)
			if aHigh <= bLow+touchMargin || bHigh <= aLow+touchMargin {
				return false
			}
		}
	}
	return true
}

func nearEdge(p, q, r Point, limit float64) bool {
	x, y := r.X-q.X, r.Y-q.Y
	length := float64(x*x) + float64(y*y)
	t := 0.0
	if length != 0 {
		t = max(0, min(1, (float64((p.X-q.X)*x)+float64((p.Y-q.Y)*y))/length))
	}
	dx, dy := p.X-q.X-float64(t*x), p.Y-q.Y-float64(t*y)
	return float64(dx*dx)+float64(dy*dy) < limit-touchMargin
}

func anyNear(a, b Polygon, limit float64) bool {
	for _, p := range a {
		for i, q := range b {
			if nearEdge(p, q, b[(i+1)%len(b)], limit) {
				return true
			}
		}
	}
	return false
}

func tooClose(a, b Polygon, clearance float64) bool {
	if a.box().apart(b.box(), clearance) {
		return false
	}
	if overlaps(a, b) {
		return true
	}
	if clearance == 0 {
		return false
	}
	limit := clearance * clearance
	return anyNear(a, b, limit) || anyNear(b, a, limit)
}

func (b Bounds) contains(p Point) bool {
	if p.X < b.Left || p.X > b.Right || p.Y < b.Bottom || p.Y > b.Top {
		return false
	}
	return math.Abs(p.X-(b.Left+b.Right)/2)/((b.Right-b.Left)/2)+math.Abs(p.Y-(b.Bottom+b.Top)/2)/((b.Top-b.Bottom)/2) <= 1
}

func (l *Layout) building(id string) *Building {
	return find(l.Buildings, func(b *Building) bool { return b.ID == id })
}

func (l *Layout) position(b *Building, placed BuildingLayout) Point {
	if p, ok := placed.Positions[b.ID]; ok {
		return p
	}
	return b.Position
}

func (l *Layout) footprints(b *Building, at Point) []Polygon {
	moved := make([]Polygon, len(b.Footprints))
	for i, f := range b.Footprints {
		moved[i] = f.at(at)
	}
	return moved
}

func (l *Layout) occupied(placed BuildingLayout, built func(*Building) bool, except string) []Polygon {
	var ground []Polygon
	for i := range l.Buildings {
		if b := &l.Buildings[i]; b.ID != except && built(b) {
			ground = append(ground, l.footprints(b, l.position(b, placed))...)
		}
	}
	return ground
}

func (l *Layout) fits(b *Building, at Point, occupied []Polygon) bool {
	for _, polygon := range l.footprints(b, at) {
		for _, p := range polygon {
			if !l.Bounds.contains(p) {
				return false
			}
		}
		for _, o := range l.Obstacles {
			if tooClose(polygon, o.Polygon, o.Clearance) {
				return false
			}
		}
		for _, road := range l.Roads {
			if tooClose(polygon, road, l.RoadClearance) {
				return false
			}
		}
		for _, other := range occupied {
			if overlaps(polygon, other) {
				return false
			}
		}
	}
	return true
}

func (l *Layout) valid(placed BuildingLayout, built func(*Building) bool) bool {
	for i := range l.Buildings {
		b := &l.Buildings[i]
		if built(b) && !l.fits(b, l.position(b, placed), l.occupied(placed, built, b.ID)) {
			return false
		}
	}
	return true
}

func (l *Layout) ground(placed BuildingLayout, buildings []*Building) []Polygon {
	var ground []Polygon
	for _, b := range buildings {
		ground = append(ground, l.footprints(b, l.position(b, placed))...)
	}
	return ground
}

func (l *Layout) repaired(placed BuildingLayout, built func(*Building) bool) (BuildingLayout, bool) {
	var kept, blocked []*Building
	for _, custom := range []bool{true, false} {
		for i := range l.Buildings {
			b := &l.Buildings[i]
			if _, saved := placed.Positions[b.ID]; saved != custom || !built(b) {
				continue
			}
			if l.fits(b, l.position(b, placed), l.ground(placed, kept)) {
				kept = append(kept, b)
			} else {
				blocked = append(blocked, b)
			}
		}
	}
	for _, b := range blocked {
		at, ok := l.nearestFree(b, l.position(b, placed), l.ground(placed, kept))
		if !ok {
			return BuildingLayout{}, false
		}
		placed = l.place(placed, b, at)
		kept = append(kept, b)
	}
	return placed, l.valid(placed, built)
}

func (l *Layout) grid() []Point {
	l.choicesOnce.Do(func() {
		for u := -searchRadius; u <= searchRadius; u++ {
			for v := -searchRadius; v <= searchRadius; v++ {
				p := Point{float64(u-v) * l.Snap.X, float64(u+v) * l.Snap.Y}
				if l.Bounds.contains(p) {
					l.choices = append(l.choices, p)
				}
			}
		}
	})
	return l.choices
}

func (l *Layout) nearestFree(b *Building, from Point, occupied []Polygon) (Point, bool) {
	away := func(p Point) float64 {
		dx, dy := p.X-from.X, p.Y-from.Y
		return float64(dx*dx) + float64(dy*dy)
	}
	choices := append(slices.Clone(l.grid()), b.Position)
	slices.SortStableFunc(choices, func(p, q Point) int {
		for _, d := range []float64{away(p) - away(q), q.Y - p.Y, p.X - q.X} {
			if d < 0 {
				return -1
			}
			if d > 0 {
				return 1
			}
		}
		return 0
	})
	for _, p := range choices {
		if l.fits(b, p, occupied) {
			return p, true
		}
	}
	return Point{}, false
}

func (l *Layout) place(placed BuildingLayout, b *Building, at Point) BuildingLayout {
	positions := make(map[string]Point, len(placed.Positions)+1)
	for id, p := range placed.Positions {
		positions[id] = p
	}
	positions[b.ID] = at
	if at == b.Position {
		delete(positions, b.ID)
	}
	return BuildingLayout{Version: layoutVersion, Positions: positions}
}

func (f *Farm) built(b *Building) bool {
	switch b.Kind {
	case kindMachine:
		return find(f.State.Machines, func(m *Machine) bool { return m.BuildingID == b.ID }) != nil
	case kindPen:
		site := find(f.catalog.Pens, func(p *PenSite) bool { return p.BuildingID == b.ID })
		if site == nil {
			return false
		}
		plot := f.plot(site.Plot)
		return plot != nil && plot.Unlocked && plot.Residents != nil
	default:
		return true
	}
}

func (f *Farm) moveBuilding(id string, at *Point) error {
	l := &f.catalog.Layout
	b := l.building(id)
	if b == nil || at == nil || !f.built(b) {
		return errPickBuilt
	}
	if math.IsNaN(at.X) || math.IsNaN(at.Y) || math.Abs(at.X) > positionLimit || math.Abs(at.Y) > positionLimit {
		return errPlaceBlocked
	}
	placed := l.place(f.State.BuildingLayout, b, *at)
	if !l.valid(placed, f.built) {
		return errPlaceBlocked
	}
	f.State.BuildingLayout = placed
	return nil
}

func (f *Farm) purchaseLayout(id string) (BuildingLayout, bool) {
	l, current := &f.catalog.Layout, f.State.BuildingLayout
	b := l.building(id)
	if b == nil || f.built(b) {
		return BuildingLayout{}, false
	}
	from, occupied := l.position(b, current), l.occupied(current, f.built, b.ID)
	if l.fits(b, from, occupied) {
		return current, true
	}
	at, ok := l.nearestFree(b, from, occupied)
	if !ok {
		return BuildingLayout{}, false
	}
	return l.place(current, b, at), true
}
