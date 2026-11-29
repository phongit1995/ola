package push

import (
	"ola-chat-server/internal/constants"
	"ola-chat-server/internal/models"
)

type notifGate int

const (
	gateNone notifGate = iota
	gateMessage
	gateMe
	gateMoment
)

type NotifSettings struct {
	Message bool
	Me      bool
	Moment  bool
}

func DefaultNotifSettings() NotifSettings {
	return NotifSettings{Message: true, Me: true, Moment: true}
}

func (n NotifSettings) Allows(gate notifGate) bool {
	switch gate {
	case gateMessage:
		return n.Message
	case gateMe:
		return n.Me
	case gateMoment:
		return n.Moment
	default:
		return true
	}
}

type cachedNotifSettings struct {
	NotifMessage *bool `json:"notifMessage"`
	NotifMe      *bool `json:"notifMe"`
	NotifMoment  *bool `json:"notifMoment"`
}

func (c cachedNotifSettings) allows(gate notifGate) (bool, bool) {
	var value *bool
	switch gate {
	case gateMessage:
		value = c.NotifMessage
	case gateMe:
		value = c.NotifMe
	case gateMoment:
		value = c.NotifMoment
	}
	if value == nil {
		return false, false
	}
	return *value, true
}

func meNotifGate(notificationType string) notifGate {
	switch notificationType {
	case models.MeNotificationMomentComment, models.MeNotificationMomentReaction:
		return gateMoment
	default:
		return gateMe
	}
}

func friendContentGate(kind string) notifGate {
	if kind == constants.FriendContentMoment {
		return gateMoment
	}
	return gateMe
}
