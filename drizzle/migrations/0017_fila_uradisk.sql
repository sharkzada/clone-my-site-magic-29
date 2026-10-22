-- Fila estilo UraDisk: finalizar atendimento + carimbo de quando foi assumida.
ALTER TABLE public.conversas
  ADD COLUMN IF NOT EXISTS finalizada_em timestamptz,
  ADD COLUMN IF NOT EXISTS assumida_em timestamptz;

CREATE INDEX IF NOT EXISTS conversas_fila_idx
  ON public.conversas (aguardando_atendente, finalizada_em, ultima_mensagem_em DESC);
