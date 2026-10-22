-- PDF no chat + histórico de solicitações de documentos na conta do paciente
ALTER TABLE public.mensagens_chat
  ADD COLUMN IF NOT EXISTS anexo text;

CREATE TABLE IF NOT EXISTS public.documentos_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id uuid NOT NULL,
  conversa_id uuid REFERENCES public.conversas(id) ON DELETE SET NULL,
  canal text NOT NULL DEFAULT 'atestado',
  titulo text NOT NULL,
  codigo_ref text,
  operador_codigo text,
  pdf_anexo text,
  finalizada_em timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS documentos_historico_cliente_idx
  ON public.documentos_historico (cliente_id, finalizada_em DESC);

ALTER TABLE public.documentos_historico ENABLE ROW LEVEL SECURITY;
