-- Operador Esther: documentos com Dr. Abdalla Chafic Felipe (CRM 127960).
-- Rode no Supabase SQL Editor se o painel ainda negar o acesso após o deploy.

INSERT INTO public.acessos_previos (email, papel)
VALUES ('estherteixeirafreitassilva@gmail.com', 'operador')
ON CONFLICT (email) DO UPDATE SET papel = EXCLUDED.papel;

INSERT INTO public.operadores (nome, codigo, email, regiao, ativo)
SELECT 'Esther Teixeira', 'esther01', 'estherteixeirafreitassilva@gmail.com', 'SP', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.operadores WHERE lower(email) = 'estherteixeirafreitassilva@gmail.com'
);

DO $$
DECLARE
  uid uuid;
BEGIN
  SELECT id INTO uid
  FROM auth.users
  WHERE lower(email) = 'estherteixeirafreitassilva@gmail.com'
  LIMIT 1;

  IF uid IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT uid, 'operador'::public.app_role
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'operador'::public.app_role
    );

    DELETE FROM public.acessos_pendentes WHERE user_id = uid;
  END IF;
END $$;
