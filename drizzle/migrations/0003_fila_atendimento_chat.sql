ALTER TABLE public.conversas ADD COLUMN IF NOT EXISTS aguardando_atendente boolean NOT NULL DEFAULT false;
ALTER TABLE public.conversas ADD COLUMN IF NOT EXISTS atendente_pedido_em timestamptz;