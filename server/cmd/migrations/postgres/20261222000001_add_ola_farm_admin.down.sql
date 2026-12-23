DELETE FROM public.farm_operations WHERE kind IN ('admin_edit', 'admin_reset');
ALTER TABLE public.farm_operations DROP CONSTRAINT IF EXISTS farm_operations_kind_check;
ALTER TABLE public.farm_operations ADD CONSTRAINT farm_operations_kind_check CHECK (((kind)::text = ANY ((ARRAY['create'::character varying, 'actions'::character varying, 'restart'::character varying, 'exchange'::character varying, 'cancel_order'::character varying])::text[])));
ALTER TABLE public.farm_operations DROP COLUMN IF EXISTS note, DROP COLUMN IF EXISTS admin_id;
DROP INDEX IF EXISTS public.idx_farms_updated_at;
ALTER TABLE public.farms DROP COLUMN IF EXISTS blocked_reason, DROP COLUMN IF EXISTS blocked_at;
