package olafarm

import (
	"ola-chat-server/internal/game/games/farm"

	"go.uber.org/dig"
)

func Provider(c *dig.Container) error {
	providers := []interface{}{
		farm.LoadCatalog,
		NewRepository,
		NewService,
		NewController,
		NewRouter,
	}

	for _, p := range providers {
		if err := c.Provide(p); err != nil {
			return err
		}
	}

	return nil
}
