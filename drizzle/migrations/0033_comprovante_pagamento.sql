-- Comprovante de pagamento (PDF) anexado na validação do atestado
ALTER TABLE public.atestados
  ADD COLUMN IF NOT EXISTS comprovante_pagamento text;

COMMENT ON COLUMN public.atestados.comprovante_pagamento IS
  'Data URL do PDF do comprovante anexado ao validar o documento.';
