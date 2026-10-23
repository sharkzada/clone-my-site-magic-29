-- Hospital/unidade para logo de fundo no relatório CFM (igual ao atestado).
ALTER TABLE public.encaminhamentos
  ADD COLUMN IF NOT EXISTS hospital text;
