ALTER TABLE public.clientes
ADD COLUMN IF NOT EXISTS taxas_saque_creditadas integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.clientes.taxas_saque_creditadas IS 'Quantidade de créditos de R$ 1 concedidos ao atingir cada faixa acumulada de R$ 15 em ganhos de indicação.';

WITH metas AS (
  SELECT
    c.user_id,
    floor(COALESCE(sum(g.valor), 0) / 15)::integer AS quantidade
  FROM public.clientes c
  LEFT JOIN public.indicacoes_ganhos g ON g.indicador_id = c.user_id
  GROUP BY c.user_id
)
UPDATE public.clientes c
SET saldo = round(c.saldo + metas.quantidade, 2),
    taxas_saque_creditadas = metas.quantidade
FROM metas
WHERE c.user_id = metas.user_id
  AND metas.quantidade > c.taxas_saque_creditadas;

CREATE OR REPLACE FUNCTION public.creditar_indicacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _indicador uuid;
  _valor numeric;
  _ganho_inserido boolean := false;
  _total_ganhos numeric := 0;
  _metas_atingidas integer := 0;
  _creditos_anteriores integer := 0;
  _novos_creditos integer := 0;
BEGIN
  IF NEW.pagamento_status = 'pago' AND OLD.pagamento_status IS DISTINCT FROM 'pago' AND NEW.cliente_id IS NOT NULL THEN
    SELECT indicado_por INTO _indicador FROM public.clientes WHERE user_id = NEW.cliente_id;
    IF _indicador IS NOT NULL AND _indicador <> NEW.cliente_id THEN
      SELECT indicacao_valor INTO _valor FROM public.site_config LIMIT 1;
      _valor := COALESCE(_valor, 5);
      IF _valor > 0 THEN
        INSERT INTO public.indicacoes_ganhos (indicador_id, indicado_id, atestado_id, valor)
        VALUES (_indicador, NEW.cliente_id, NEW.id, _valor)
        ON CONFLICT (atestado_id) DO NOTHING;
        _ganho_inserido := FOUND;

        IF _ganho_inserido THEN
          SELECT COALESCE(sum(valor), 0)
          INTO _total_ganhos
          FROM public.indicacoes_ganhos
          WHERE indicador_id = _indicador;

          _metas_atingidas := floor(_total_ganhos / 15)::integer;

          SELECT taxas_saque_creditadas
          INTO _creditos_anteriores
          FROM public.clientes
          WHERE user_id = _indicador
          FOR UPDATE;

          _novos_creditos := greatest(_metas_atingidas - COALESCE(_creditos_anteriores, 0), 0);

          UPDATE public.clientes
          SET saldo = round(saldo + _valor + _novos_creditos, 2),
              taxas_saque_creditadas = COALESCE(taxas_saque_creditadas, 0) + _novos_creditos
          WHERE user_id = _indicador;
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;