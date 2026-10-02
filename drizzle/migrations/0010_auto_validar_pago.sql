CREATE OR REPLACE FUNCTION public.auto_validar_pago()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.pagamento_status = 'pago' AND NEW.status = 'pendente' THEN
    NEW.status := 'validado';
    NEW.validado_em := COALESCE(NEW.validado_em, now());
    NEW.data_emissao := COALESCE(NEW.data_emissao, current_date);
    NEW.emitido_em := COALESCE(NEW.emitido_em, now());
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS atestados_auto_validar ON public.atestados;
CREATE TRIGGER atestados_auto_validar BEFORE INSERT OR UPDATE ON public.atestados
FOR EACH ROW EXECUTE FUNCTION public.auto_validar_pago();
UPDATE public.atestados SET status = 'validado' WHERE pagamento_status = 'pago' AND status = 'pendente';