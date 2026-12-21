-- Libera clarabferrer21@gmail.com (admin + operador), conta Google atual da Ana Clara.
-- Rode no Supabase SQL Editor se o painel ainda negar o acesso após o deploy.

INSERT INTO public.acessos_previos (email, papel)
VALUES ('clarabferrer21@gmail.com', 'admin')
ON CONFLICT (email) DO UPDATE SET papel = EXCLUDED.papel;

INSERT INTO public.operadores (nome, codigo, email, regiao, ativo)
SELECT 'Ana Clara', 'anacl21', 'clarabferrer21@gmail.com', 'RJ', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.operadores WHERE lower(email) = 'clarabferrer21@gmail.com'
);

DO $$
DECLARE
  uid uuid;
BEGIN
  SELECT id INTO uid
  FROM auth.users
  WHERE lower(email) = 'clarabferrer21@gmail.com'
  LIMIT 1;

  IF uid IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT uid, 'admin'::public.app_role
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'admin'::public.app_role
    );
    INSERT INTO public.user_roles (user_id, role)
    SELECT uid, 'operador'::public.app_role
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'operador'::public.app_role
    );

    DELETE FROM public.acessos_pendentes WHERE user_id = uid;
  END IF;
END $$;
