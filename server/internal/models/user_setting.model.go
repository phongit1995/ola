package models

import (
	"time"

	"github.com/google/uuid"
)

const (
	SettingMessagePrivacyAll     = "all"
	SettingMessagePrivacyFriends = "friends"

	SettingMeVisibilityAll     = "all"
	SettingMeVisibilityFriends = "friends"

	SettingCommentPrivacyAll     = "all"
	SettingCommentPrivacyFriends = "friends"

	SettingFontSizeSmall  = "small"
	SettingFontSizeMedium = "medium"
	SettingFontSizeLarge  = "large"

	SettingGiftWallPrivacyAll     int16 = 0
	SettingGiftWallPrivacyFriends int16 = 1
	SettingGiftWallPrivacyOnlyMe  int16 = 2
)

type UserSetting struct {
	UserID                  uuid.UUID `gorm:"type:uuid;primaryKey"`
	MessagePrivacy          string    `gorm:"type:varchar(20);not null"`
	MeVisibility            string    `gorm:"type:varchar(20);not null"`
	CommentPrivacy          string    `gorm:"type:varchar(20);not null"`
	ShowBirthday            bool      `gorm:"not null"`
	ShowInterested          bool      `gorm:"not null"`
	NotifMessage            bool      `gorm:"not null"`
	NotifSound              bool      `gorm:"not null"`
	NotifMe                 bool      `gorm:"not null"`
	NotifMoment             bool      `gorm:"not null"`
	SoundGame               bool      `gorm:"not null"`
	SoundKen                bool      `gorm:"not null"`
	FontSize                string    `gorm:"type:varchar(20);not null"`
	WallpaperURL            string    `gorm:"type:text;not null"`
	VipStorePrivacy         int16     `gorm:"not null;default:0"`
	GiftWallPrivacy         int16     `gorm:"not null;default:0"`
	AvatarFrameStorePrivacy int16     `gorm:"not null;default:0"`
	CreatedAt               time.Time `gorm:"not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt               time.Time `gorm:"not null;default:CURRENT_TIMESTAMP"`
}

func (UserSetting) TableName() string {
	return "user_settings"
}
