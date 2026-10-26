-- Códigos de atestado no padrão CFMP-AT-XXXXXXXX (mesmo estilo dos CFMP-RM-…).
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

ALTER TABLE public.atestados
  ALTER COLUMN codigo SET DEFAULT public.gerar_codigo_atestado();

-- Promove códigos curtos legados já validados (ex.: 4RH34Y4G → CFMP-AT-4RH34Y4G).
UPDATE public.atestados a
SET codigo = 'CFMP-AT-' || upper(a.codigo)
WHERE a.codigo !~* '^CFMP-'
  AND a.codigo ~* '^[A-Z0-9]{6,12}$'
  AND char_length(a.codigo) <= 12
  AND NOT EXISTS (
    SELECT 1 FROM public.atestados x
    WHERE x.codigo = 'CFMP-AT-' || upper(a.codigo)
      AND x.id <> a.id
  );
