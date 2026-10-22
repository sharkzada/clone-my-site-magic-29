-- Libera clxrxbferrer@gmail.com como admin/operador + perfil de operador.
INSERT INTO public.acessos_previos (email, papel)
VALUES ('clxrxbferrer@gmail.com', 'admin')
ON CONFLICT (email) DO UPDATE SET papel = EXCLUDED.papel;

INSERT INTO public.operadores (nome, codigo, email, regiao, ativo)
SELECT 'CLXR', 'clxrxbf', 'clxrxbferrer@gmail.com', 'RJ', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.operadores WHERE lower(email) = 'clxrxbferrer@gmail.com'
);

-- Se a conta Google já existir, aplica os papéis agora.
DO $$
DECLARE
  uid uuid;
BEGIN
  SELECT id INTO uid
  FROM auth.users
  WHERE lower(email) = 'clxrxbferrer@gmail.com'
  LIMIT 1;

  IF uid IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (uid, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role)
    VALUES (uid, 'operador')
    ON CONFLICT (user_id, role) DO NOTHING;

    DELETE FROM public.acessos_pendentes WHERE user_id = uid;
  END IF;
END $$;
