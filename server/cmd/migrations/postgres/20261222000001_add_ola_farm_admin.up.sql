ALTER TABLE public.farms
    ADD COLUMN IF NOT EXISTS blocked_at timestamp with time zone,
    ADD COLUMN IF NOT EXISTS blocked_reason character varying(255);

CREATE INDEX IF NOT EXISTS idx_farms_updated_at ON public.farms USING btree (updated_at DESC);

ALTER TABLE public.farm_operations
    ADD COLUMN IF NOT EXISTS admin_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS note character varying(255);

ALTER TABLE public.farm_operations DROP CONSTRAINT IF EXISTS farm_operations_kind_check;
ALTER TABLE public.farm_operations ADD CONSTRAINT farm_operations_kind_check CHECK (((kind)::text = ANY ((ARRAY['create'::character varying, 'actions'::character varying, 'restart'::character varying, 'exchange'::character varying, 'cancel_order'::character varying, 'admin_edit'::character varying, 'admin_reset'::character varying])::text[])));
