ALTER TABLE user_settings
    DROP COLUMN IF EXISTS notif_moment,
    DROP COLUMN IF EXISTS notif_me;
