package adminuser

import (
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"time"

	"ola-chat-server/internal/apperr"
	"ola-chat-server/internal/modules/user"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

const dateOfBirthLayout = "2006-01-02"

var (
	errInvalidEmail       = errors.New("invalid email")
	errInvalidDateOfBirth = errors.New("invalid date of birth")
	minDateOfBirth        = time.Date(1900, time.January, 1, 0, 0, 0, 0, time.UTC)
)

func (s *Service) UpdateContact(id uuid.UUID, req *UpdateContactRequest, adminID uuid.UUID) (*UserDetail, error) {
	current, err := s.repo.FindByIDUnscoped(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	fields := map[string]interface{}{}
	if req.Email != nil {
		emailFields, err := s.emailFields(id, current.Email, current.EmailVerified, *req.Email)
		if err != nil {
			return nil, err
		}
		for k, v := range emailFields {
			fields[k] = v
		}
	}
	if req.Phone != nil {
		fields["phone"] = strings.TrimSpace(*req.Phone)
	}
	if req.DateOfBirth != nil {
		dob, err := parseDateOfBirth(*req.DateOfBirth, time.Now())
		if err != nil {
			return nil, err
		}
		fields["date_of_birth"] = dob
	}

	if len(fields) > 0 {
		if err := s.repo.UpdateContact(id, fields); err != nil {
			return nil, err
		}
		if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
			s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
		}
		s.logger.Infow("Admin updated user contact", "user_id", id, "admin_id", adminID, "fields", contactFieldNames(fields))
	}

	u, err := s.repo.FindByIDUnscoped(id)
	if err != nil {
		return nil, err
	}
	return toDetail(u), nil
}

func (s *Service) emailFields(id uuid.UUID, currentEmail string, currentVerified bool, input string) (map[string]interface{}, error) {
	email := strings.ToLower(strings.TrimSpace(input))
	if email == "" {
		return map[string]interface{}{"email": "", "email_verified": false}, nil
	}
	if currentVerified && strings.EqualFold(currentEmail, email) {
		return nil, nil
	}
	if !isValidEmail(email) {
		return nil, errInvalidEmail
	}
	taken, err := s.authRepo.EmailVerifiedByOther(email, id)
	if err != nil {
		return nil, err
	}
	if taken {
		return nil, errEmailTaken
	}
	return map[string]interface{}{
		"email":             email,
		"email_verified":    true,
		"email_verified_at": gorm.Expr("NOW()"),
	}, nil
}

func isValidEmail(email string) bool {
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return false
	}
	at := strings.LastIndex(email, "@")
	return at > 0 && strings.Contains(email[at+1:], ".")
}

func parseDateOfBirth(value string, now time.Time) (*time.Time, error) {
	value = strings.TrimSpace(value)
	if value == "" {
		return nil, nil
	}
	dob, err := time.Parse(dateOfBirthLayout, value)
	if err != nil || dob.Before(minDateOfBirth) || dob.After(now) {
		return nil, errInvalidDateOfBirth
	}
	return &dob, nil
}

func contactFieldNames(fields map[string]interface{}) []string {
	names := make([]string, 0, len(fields))
	for k := range fields {
		names = append(names, k)
	}
	return names
}
