CREATE TABLE IF NOT EXISTS public.farms (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    state jsonb NOT NULL,
    revision bigint NOT NULL CHECK (revision >= 1),
    epoch integer NOT NULL CHECK (epoch >= 1),
    catalog_version character varying(32) NOT NULL,
    settled_at_ms bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_farms_user ON public.farms USING btree (user_id);

CREATE TABLE IF NOT EXISTS public.farm_operations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    farm_id uuid NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    command_id uuid NOT NULL,
    kind character varying(16) NOT NULL,
    request_hash character varying(64) NOT NULL,
    epoch integer NOT NULL,
    revision bigint NOT NULL,
    applied integer NOT NULL,
    error_code character varying(64),
    actions jsonb,
    coins_delta bigint NOT NULL,
    diamonds_delta bigint NOT NULL,
    xp_delta bigint NOT NULL,
    coins_after bigint NOT NULL,
    diamonds_after bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT farm_operations_kind_check CHECK (((kind)::text = ANY ((ARRAY['create'::character varying, 'actions'::character varying, 'restart'::character varying, 'exchange'::character varying, 'cancel_order'::character varying])::text[])))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_farm_operations_command ON public.farm_operations USING btree (farm_id, command_id);
CREATE INDEX IF NOT EXISTS idx_farm_operations_farm_created ON public.farm_operations USING btree (farm_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.farm_ken_exchanges (
    order_id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    farm_id uuid NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    diamonds integer NOT NULL CHECK (diamonds > 0),
    ken integer NOT NULL CHECK (ken > 0),
    ken_per_diamond integer NOT NULL CHECK (ken_per_diamond > 0),
    ken_transaction_id uuid NOT NULL REFERENCES public.ken_transactions(id),
    ken_after integer NOT NULL,
    diamonds_after bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT farm_ken_exchanges_amount_check CHECK (((ken)::bigint = ((diamonds)::bigint * (ken_per_diamond)::bigint)))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_farm_ken_exchanges_transaction ON public.farm_ken_exchanges USING btree (ken_transaction_id);
CREATE INDEX IF NOT EXISTS idx_farm_ken_exchanges_user_created ON public.farm_ken_exchanges USING btree (user_id, created_at DESC);
