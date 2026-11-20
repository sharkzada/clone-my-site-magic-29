-- CID passa a ser padrão em todo atestado (não é mais adicional pago).
UPDATE public.site_config
SET cid_para_todos = true
WHERE id = true;

UPDATE public.adicionais
SET visivel = false
WHERE chave = 'cid';
