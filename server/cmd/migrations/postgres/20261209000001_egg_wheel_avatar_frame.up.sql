ALTER TABLE public.egg_categories DROP CONSTRAINT IF EXISTS egg_categories_type_check;
ALTER TABLE public.egg_categories ADD CONSTRAINT egg_categories_type_check CHECK (((type)::text = ANY ((ARRAY['nothing'::character varying, 'vip_icon'::character varying, 'ken'::character varying, 'vip_days'::character varying, 'avatar_frame'::character varying])::text[])));

ALTER TABLE public.wheel_segments DROP CONSTRAINT IF EXISTS wheel_segments_kind_check;
ALTER TABLE public.wheel_segments ADD CONSTRAINT wheel_segments_kind_check CHECK (((kind)::text = ANY ((ARRAY['miss'::character varying, 'ken_fixed'::character varying, 'ken_random'::character varying, 'vip_days'::character varying, 'vip_item'::character varying, 'vip_random'::character varying, 'avatar_frame'::character varying])::text[])));

ALTER TABLE public.egg_rewards ADD COLUMN IF NOT EXISTS frame_id character varying(8);
ALTER TABLE public.egg_draws ADD COLUMN IF NOT EXISTS frame_id character varying(8);
ALTER TABLE public.wheel_segments ADD COLUMN IF NOT EXISTS frame_id character varying(8);
ALTER TABLE public.wheel_spins ADD COLUMN IF NOT EXISTS frame_id character varying(8);

ALTER TABLE public.user_avatar_frames DROP CONSTRAINT IF EXISTS user_avatar_frames_source_check;
ALTER TABLE public.user_avatar_frames ADD CONSTRAINT user_avatar_frames_source_check CHECK (((source)::text = ANY ((ARRAY['purchase'::character varying, 'gift'::character varying, 'transfer'::character varying, 'gift_code'::character varying, 'admin'::character varying, 'checkin'::character varying, 'egg'::character varying, 'wheel'::character varying])::text[])));

DROP INDEX IF EXISTS public.uq_user_avatar_frames_owner_permanent;
CREATE INDEX IF NOT EXISTS idx_user_avatar_frames_owner_permanent ON public.user_avatar_frames USING btree (user_id, frame_id) WHERE ((deleted_at IS NULL) AND (expires_at IS NULL));
