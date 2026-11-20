-- Liga Microsoft Clarity (Project ID zglqwnpj92) e ativa o rastreamento.
-- Rode no Supabase SQL Editor se o painel ainda mostrar Clarity vazio.

UPDATE public.site_config
SET
  clarity_id = 'zglqwnpj92',
  rastreamento_ativo = true
WHERE id = true;
