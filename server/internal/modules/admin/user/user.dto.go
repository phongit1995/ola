package adminuser

import (
	"time"

	"ola-chat-server/internal/modules/moderation"

	userModule "ola-chat-server/internal/modules/user"
)

type ViolationSummary = moderation.ViolationSummary

type UserListItem struct {
	ID            string `json:"id"`
	Username      string `json:"username"`
	FullName      string `json:"fullName,omitempty"`
	Email         string `json:"email,omitempty"`
	Avatar        string `json:"avatar,omitempty"`
	Gender        string `json:"gender,omitempty"`
	Ken           int    `json:"ken"`
	IsVip         bool   `json:"isVip"`
	IsActive      bool   `json:"isActive"`
	LockedUntil   string `json:"lockedUntil,omitempty"`
	LockReason    string `json:"lockReason,omitempty"`
	EmailVerified bool   `json:"emailVerified"`
	CreatedAt     string `json:"createdAt"`
	LastLoginAt   string `json:"lastLoginAt,omitempty"`
	DeletedAt     string `json:"deletedAt,omitempty"`
}

type ListUsersResponse struct {
	Items  []UserListItem `json:"items"`
	Total  int64          `json:"total"`
	Limit  int            `json:"limit"`
	Offset int            `json:"offset"`
}

type UserDetail struct {
	ID              string `json:"id"`
	Username        string `json:"username"`
	FullName        string `json:"fullName,omitempty"`
	Email           string `json:"email,omitempty"`
	Avatar          string `json:"avatar,omitempty"`
	Phone           string `json:"phone,omitempty"`
	Bio             string `json:"bio,omitempty"`
	Gender          string `json:"gender,omitempty"`
	DateOfBirth     string `json:"dateOfBirth,omitempty"`
	Ken             int    `json:"ken"`
	IsVip           bool   `json:"isVip"`
	VipUsed         string `json:"vipUsed,omitempty"`
	VipEndTime      string `json:"vipEndTime,omitempty"`
	VipUsedExpires  string `json:"vipUsedExpiresAt,omitempty"`
	AvatarFrameID   string `json:"avatarFrameId,omitempty"`
	FrameExpiresAt  string `json:"avatarFrameExpiresAt,omitempty"`
	FollowerCount   int    `json:"followerCount"`
	FollowingCount  int    `json:"followingCount"`
	IsActive        bool   `json:"isActive"`
	LockedUntil     string `json:"lockedUntil,omitempty"`
	LockReason      string `json:"lockReason,omitempty"`
	EmailVerified   bool   `json:"emailVerified"`
	EmailVerifiedAt string `json:"emailVerifiedAt,omitempty"`
	LastLoginIP     string `json:"lastLoginIp,omitempty"`
	LastLoginAt     string `json:"lastLoginAt,omitempty"`
	CreatedAt       string `json:"createdAt"`
	UpdatedAt       string `json:"updatedAt"`
	DeletedAt       string `json:"deletedAt,omitempty"`
}

type VipIconItem struct {
	InstanceID string  `json:"instanceId"`
	TypeID     int16   `json:"typeId"`
	IsLocked   bool    `json:"isLocked"`
	IsUsing    bool    `json:"isUsing"`
	Source     string  `json:"source,omitempty"`
	AcquiredAt string  `json:"acquiredAt,omitempty"`
	Locked     bool    `json:"locked"`
	ExpiresAt  *string `json:"expiresAt,omitempty"`
	Expired    bool    `json:"expired,omitempty"`
}

type VipIconListResponse struct {
	Items  []VipIconItem `json:"items"`
	Total  int64         `json:"total"`
	Limit  int           `json:"limit"`
	Offset int           `json:"offset"`
}

type SessionItem struct {
	ID           string `json:"id"`
	DeviceName   string `json:"deviceName,omitempty"`
	Platform     string `json:"platform,omitempty"`
	AppVersion   string `json:"appVersion,omitempty"`
	IPAddress    string `json:"ipAddress,omitempty"`
	UserAgent    string `json:"userAgent,omitempty"`
	IsActive     bool   `json:"isActive"`
	LastActiveAt string `json:"lastActiveAt,omitempty"`
	CreatedAt    string `json:"createdAt"`
	RevokedAt    string `json:"revokedAt,omitempty"`
}

type SessionListResponse struct {
	Items  []SessionItem `json:"items"`
	Total  int64         `json:"total"`
	Limit  int           `json:"limit"`
	Offset int           `json:"offset"`
}

type ListFilter struct {
	Query          string
	IP             string
	IsActive       *bool
	Gender         string
	Vip            *bool
	EmailVerified  *bool
	IncludeDeleted bool
	SortBy         string
	SortDir        string
	Limit          int
	Offset         int
}

type UpdateStatusRequest struct {
	IsActive *bool `json:"isActive" binding:"required" example:"false"`
}

type UpdateUsernameRequest struct {
	Username string `json:"username" binding:"required" example:"john_doe"`
}

type UpdateContactRequest struct {
	Email       *string `json:"email" binding:"omitempty,max=255" example:"user@gmail.com"`
	Phone       *string `json:"phone" binding:"omitempty,max=20" example:"0987654321"`
	DateOfBirth *string `json:"dateOfBirth" example:"1990-01-01"`
}

type ResetPasswordRequest struct {
	Password string `json:"password" binding:"required" example:"newpass123"`
}

type GrantVipRequest struct {
	VipTypeID     int16 `json:"vipTypeId" binding:"required,min=1,max=138" example:"4"`
	ExpiresInDays int   `json:"expiresInDays" binding:"omitempty,min=0,max=3650" example:"7"`
	Locked        bool  `json:"locked" example:"true"`
}

type UpdateVipRequest struct {
	ExpiresAt *time.Time `json:"expiresAt" example:"2026-11-25T13:00:00Z"`
	Locked    bool       `json:"locked" example:"true"`
}

type AddVipDaysRequest struct {
	Action string `json:"action" binding:"omitempty,oneof=add subtract" example:"add"`
	Days   int    `json:"days" binding:"required,min=1,max=3650" example:"30"`
}

type AddVipDaysResponse struct {
	Days       int    `json:"days"`
	VipEndTime string `json:"vipEndTime"`
}

type UsernameChangeUser = userModule.UserBrief

type UsernameChangeItem struct {
	ID            string             `json:"id"`
	User          UsernameChangeUser `json:"user"`
	OldUsername   string             `json:"oldUsername"`
	NewUsername   string             `json:"newUsername"`
	Cost          int                `json:"cost"`
	ActorType     string             `json:"actorType"`
	ActorID       string             `json:"actorId,omitempty"`
	ActorUsername string             `json:"actorUsername,omitempty"`
	ActorFullName string             `json:"actorFullName,omitempty"`
	CreatedAt     string             `json:"createdAt"`
}

type UsernameChangeListResponse struct {
	Items  []UsernameChangeItem `json:"items"`
	Total  int64                `json:"total"`
	Limit  int                  `json:"limit"`
	Offset int                  `json:"offset"`
}
