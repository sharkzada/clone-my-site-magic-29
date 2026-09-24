CREATE TABLE public.clientes (
  user_id uuid PRIMARY KEY,
  nome text,
  email text,
  codigo_indicacao text NOT NULL UNIQUE,
  indicado_por uuid REFERENCES public.clientes(user_id) ON DELETE SET NULL,
  saldo numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.clientes TO authenticated;
GRANT ALL ON public.clientes TO service_role;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cliente le propria conta" ON public.clientes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "equipe le clientes" ON public.clientes FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE TRIGGER clientes_updated_at BEFORE UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.indicacoes_ganhos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  indicador_id uuid NOT NULL REFERENCES public.clientes(user_id) ON DELETE CASCADE,
  indicado_id uuid NOT NULL REFERENCES public.clientes(user_id) ON DELETE CASCADE,
  atestado_id uuid NOT NULL UNIQUE REFERENCES public.atestados(id) ON DELETE CASCADE,
  valor numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.indicacoes_ganhos TO authenticated;
GRANT ALL ON public.indicacoes_ganhos TO service_role;
ALTER TABLE public.indicacoes_ganhos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "indicador ve seus ganhos" ON public.indicacoes_ganhos FOR SELECT TO authenticated USING (indicador_id = auth.uid());
CREATE POLICY "equipe ve ganhos" ON public.indicacoes_ganhos FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

ALTER TABLE public.atestados ADD COLUMN cliente_id uuid;
ALTER TABLE public.atestados ADD COLUMN credito_usado numeric NOT NULL DEFAULT 0;
CREATE INDEX atestados_cliente_idx ON public.atestados(cliente_id);

ALTER TABLE public.site_config ADD COLUMN indicacao_valor numeric NOT NULL DEFAULT 5;
ALTER TABLE public.site_config ADD COLUMN indicacao_minimo numeric NOT NULL DEFAULT 15;

CREATE OR REPLACE FUNCTION public.creditar_indicacao()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _indicador uuid;
  _valor numeric;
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
        IF FOUND THEN
          UPDATE public.clientes SET saldo = saldo + _valor WHERE user_id = _indicador;
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atestados_creditar_indicacao AFTER UPDATE OF pagamento_status ON public.atestados
FOR EACH ROW EXECUTE FUNCTION public.creditar_indicacao();