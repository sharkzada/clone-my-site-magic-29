CREATE OR REPLACE FUNCTION public.set_atualizado_em()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.atualizado_em = now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS saques_updated_at ON public.saques;
CREATE TRIGGER saques_updated_at BEFORE UPDATE ON public.saques
FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();