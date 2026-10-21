-- Pagamento + validação de encaminhamentos (mesmo fluxo dos atestados)
-- Prévia libera na hora; QR/código só após status emitido (validado).
-- Webhook de pagamento marca pago e valida automaticamente.

ALTER TABLE public.encaminhamentos
  ADD COLUMN IF NOT EXISTS valor numeric(10,2) NOT NULL DEFAULT 49.90,
  ADD COLUMN IF NOT EXISTS pagamento_id text,
  ADD COLUMN IF NOT EXISTS pagamento_txid text,
  ADD COLUMN IF NOT EXISTS pagamento_status text NOT NULL DEFAULT 'nao_iniciado',
  ADD COLUMN IF NOT EXISTS pix_qrcode text,
  ADD COLUMN IF NOT EXISTS pix_copia_cola text,
  ADD COLUMN IF NOT EXISTS pix_expira_em timestamptz,
  ADD COLUMN IF NOT EXISTS pago_em timestamptz,
  ADD COLUMN IF NOT EXISTS telefone_contato text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS operador_codigo text;

CREATE INDEX IF NOT EXISTS encaminhamentos_pagamento_idx
  ON public.encaminhamentos (pagamento_status, created_at DESC);
