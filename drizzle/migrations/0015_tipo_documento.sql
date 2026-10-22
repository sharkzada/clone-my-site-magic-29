-- Tipo do documento editável (matriz CFM) — só estes quatro
ALTER TABLE public.encaminhamentos
  ADD COLUMN IF NOT EXISTS tipo_documento text NOT NULL DEFAULT 'RELATÓRIO MÉDICO';

-- Garante valores válidos em registros futuros (Postgres)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'encaminhamentos_tipo_documento_check'
  ) THEN
    ALTER TABLE public.encaminhamentos
      ADD CONSTRAINT encaminhamentos_tipo_documento_check
      CHECK (tipo_documento IN (
        'RELATÓRIO MÉDICO',
        'ENCAMINHAMENTO MÉDICO',
        'RECEITA MÉDICA',
        'SOLICITAÇÃO DE EXAME'
      ));
  END IF;
END $$;
