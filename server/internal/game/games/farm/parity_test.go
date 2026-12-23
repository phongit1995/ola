package farm

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"testing"
)

type parityStep struct {
	Wait   Seconds
	Action Action
	Failed bool
	Hash   string
}

func (s *parityStep) UnmarshalJSON(data []byte) error {
	var wait int64
	var failed string
	fields := []any{&wait, &s.Action, &failed, &s.Hash}
	err := json.Unmarshal(data, &fields)
	s.Wait, s.Failed = Seconds(wait), failed != ""
	return err
}

func canonical(t *testing.T, v any) []byte {
	t.Helper()
	data, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	var generic any
	if err := json.Unmarshal(data, &generic); err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	encoder := json.NewEncoder(&out)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(generic); err != nil {
		t.Fatal(err)
	}
	return bytes.TrimSpace(out.Bytes())
}

func TestRulesMatchTheGame(t *testing.T) {
	raw, err := os.ReadFile("testdata/parity.json")
	if err != nil {
		t.Fatal(err)
	}
	var fixture struct {
		Games []struct {
			Name  string
			Start json.RawMessage
			Steps []parityStep
			End   json.RawMessage
		}
	}
	if err := json.Unmarshal(raw, &fixture); err != nil {
		t.Fatal(err)
	}
	catalog := testCatalog(t)
	for _, game := range fixture.Games {
		t.Run(game.Name, func(t *testing.T) {
			f, err := Load(catalog, game.Start)
			if err != nil {
				t.Fatal(err)
			}
			for i, step := range game.Steps {
				f.Advance(step.Wait)
				next, err := f.Clone()
				if err != nil {
					t.Fatal(err)
				}
				applyErr := next.Apply(step.Action)
				if (applyErr != nil) != step.Failed {
					t.Fatalf("step %d %+v: err=%v, game failed=%v", i, step.Action, applyErr, step.Failed)
				}
				if applyErr == nil {
					f = next
				}
				if err := f.Check(); err != nil {
					t.Fatalf("step %d: %v", i, err)
				}
				sum := sha256.Sum256(canonical(t, f.State))
				if got := hex.EncodeToString(sum[:])[:len(step.Hash)]; got != step.Hash {
					action, _ := json.Marshal(step.Action)
					t.Fatalf("step %d %s: state differs from the game\n%s", i, action, canonical(t, f.State))
				}
			}
			if got, want := canonical(t, f.State), canonical(t, game.End); !bytes.Equal(got, want) {
				t.Fatalf("final state differs\n got %s\nwant %s", got, want)
			}
		})
	}
}

func testCatalog(t *testing.T) *Catalog {
	t.Helper()
	catalog, err := LoadCatalog()
	if err != nil {
		t.Fatal(err)
	}
	return catalog
}
