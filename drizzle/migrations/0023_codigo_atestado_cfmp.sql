-- Códigos de atestado no padrão CFMP-AT-XXXXXXXX (igual aos demais documentos CFMP-XX-…).
CREATE OR REPLACE FUNCTION public.gerar_codigo_atestado()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  s text := '';
  i int;
  candidato text;
BEGIN
  LOOP
    s := '';
    FOR i IN 1..8 LOOP
      s := s || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    END LOOP;
    candidato := 'CFMP-AT-' || s;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.atestados a WHERE a.codigo = candidato);
  END LOOP;
  RETURN candidato;
END;
$$;
