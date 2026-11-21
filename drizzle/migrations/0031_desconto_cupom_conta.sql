-- Desconto % permanente na conta: cada cupom resgatado soma ao total (cap 100).
ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS desconto_cupom_pct integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'clientes_desconto_cupom_pct_check'
  ) THEN
    ALTER TABLE public.clientes
      ADD CONSTRAINT clientes_desconto_cupom_pct_check
      CHECK (desconto_cupom_pct >= 0 AND desconto_cupom_pct <= 100);
  END IF;
END $$;

COMMENT ON COLUMN public.clientes.desconto_cupom_pct IS
  'Soma dos % dos cupons resgatados; aplica em qualquer compra do app.';

-- Backfill a partir dos resgates já existentes.
UPDATE public.clientes c
SET desconto_cupom_pct = LEAST(
  80,
  COALESCE(
    (
      SELECT SUM(cu.percentual)::integer
      FROM public.cupons_resgates r
      JOIN public.cupons cu ON cu.id = r.cupom_id
      WHERE r.user_id = c.user_id AND cu.ativo IS TRUE
    ),
    0
  )
);
