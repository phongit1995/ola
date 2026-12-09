UPDATE public.user_avatar_frames AS f
SET deleted_at = now()
FROM (
    SELECT id, row_number() OVER (PARTITION BY user_id, frame_id ORDER BY locked ASC, acquired_at ASC, id ASC) AS copy_rank
    FROM public.user_avatar_frames
    WHERE deleted_at IS NULL AND expires_at IS NULL
) AS ranked
WHERE f.id = ranked.id AND ranked.copy_rank > 1;

DROP INDEX IF EXISTS public.idx_user_avatar_frames_owner_permanent;
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_avatar_frames_owner_permanent ON public.user_avatar_frames USING btree (user_id, frame_id) WHERE ((deleted_at IS NULL) AND (expires_at IS NULL));

UPDATE public.user_avatar_frames SET source = 'admin' WHERE source IN ('egg', 'wheel');

ALTER TABLE public.user_avatar_frames DROP CONSTRAINT IF EXISTS user_avatar_frames_source_check;
ALTER TABLE public.user_avatar_frames ADD CONSTRAINT user_avatar_frames_source_check CHECK (((source)::text = ANY ((ARRAY['purchase'::character varying, 'gift'::character varying, 'transfer'::character varying, 'gift_code'::character varying, 'admin'::character varying, 'checkin'::character varying])::text[])));

UPDATE public.wheel_segments SET kind = 'miss' WHERE kind = 'avatar_frame';
UPDATE public.egg_categories SET type = 'nothing', is_active = false WHERE type = 'avatar_frame';

ALTER TABLE public.wheel_spins DROP COLUMN IF EXISTS frame_id;
ALTER TABLE public.wheel_segments DROP COLUMN IF EXISTS frame_id;
ALTER TABLE public.egg_draws DROP COLUMN IF EXISTS frame_id;
ALTER TABLE public.egg_rewards DROP COLUMN IF EXISTS frame_id;

ALTER TABLE public.wheel_segments DROP CONSTRAINT IF EXISTS wheel_segments_kind_check;
ALTER TABLE public.wheel_segments ADD CONSTRAINT wheel_segments_kind_check CHECK (((kind)::text = ANY ((ARRAY['miss'::character varying, 'ken_fixed'::character varying, 'ken_random'::character varying, 'vip_days'::character varying, 'vip_item'::character varying, 'vip_random'::character varying])::text[])));

ALTER TABLE public.egg_categories DROP CONSTRAINT IF EXISTS egg_categories_type_check;
ALTER TABLE public.egg_categories ADD CONSTRAINT egg_categories_type_check CHECK (((type)::text = ANY ((ARRAY['nothing'::character varying, 'vip_icon'::character varying, 'ken'::character varying, 'vip_days'::character varying])::text[])));
