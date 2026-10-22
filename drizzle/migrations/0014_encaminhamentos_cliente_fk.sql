-- Atestados não exigem FK em cliente_id; encaminhamentos também não devem
-- (equipe testando no chat não tem linha em clientes).

ALTER TABLE public.encaminhamentos
  DROP CONSTRAINT IF EXISTS encaminhamentos_cliente_id_fkey;
