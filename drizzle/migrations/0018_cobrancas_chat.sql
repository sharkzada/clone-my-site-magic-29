-- Cobranças avulsas no chat (receita, personalizado, encaminhamento…) via HubPay.
CREATE TABLE IF NOT EXISTS public.cobrancas_chat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  conversa_id uuid NOT NULL REFERENCES public.conversas(id) ON DELETE CASCADE,
  valor numeric(10,2) NOT NULL CHECK (valor >= 1),
  descricao text NOT NULL DEFAULT 'Documento médico',
  operador_codigo text,
  pagamento_id text,
  pagamento_txid text,
  pagamento_status text NOT NULL DEFAULT 'nao_iniciado',
  pix_qrcode text,
  pix_copia_cola text,
  pix_expira_em timestamptz,
  pago_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cobrancas_chat_conversa_idx
  ON public.cobrancas_chat (conversa_id, created_at DESC);

CREATE INDEX IF NOT EXISTS cobrancas_chat_codigo_idx
  ON public.cobrancas_chat (codigo);

ALTER TABLE public.cobrancas_chat ENABLE ROW LEVEL SECURITY;
