-- Cupons de desconto (%): admin gera; paciente resgata e aplica no pedido antes do Pix.
CREATE TABLE IF NOT EXISTS public.cupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL,
  percentual integer NOT NULL CHECK (percentual >= 1 AND percentual <= 100),
  max_usos integer,
  usos integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  valido_ate timestamptz,
  titulo text NOT NULL DEFAULT '',
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cupons_codigo_unico UNIQUE (codigo)
);

CREATE INDEX IF NOT EXISTS cupons_ativo_idx
  ON public.cupons (ativo, created_at DESC);

CREATE TABLE IF NOT EXISTS public.cupons_resgates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cupom_id uuid NOT NULL REFERENCES public.cupons(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  pedido_codigo text,
  desconto_reais numeric(12, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  usado_em timestamptz,
  CONSTRAINT cupons_resgates_um_por_user UNIQUE (cupom_id, user_id)
);

CREATE INDEX IF NOT EXISTS cupons_resgates_user_idx
  ON public.cupons_resgates (user_id, created_at DESC);

ALTER TABLE public.cupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cupons_resgates ENABLE ROW LEVEL SECURITY;
