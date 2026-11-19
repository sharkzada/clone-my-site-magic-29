-- Relibera clxrxbferrer@gmail.com (admin + operador) e evita recursão em is_staff.
-- Rode no Supabase SQL Editor se o painel ainda negar o acesso.

-- is_staff seguro (SECURITY DEFINER) para não quebrar policies de user_roles.
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role IN ('admin'::public.app_role, 'operador'::public.app_role)
  );
$$;

INSERT INTO public.acessos_previos (email, papel)
VALUES ('clxrxbferrer@gmail.com', 'admin')
ON CONFLICT (email) DO UPDATE SET papel = EXCLUDED.papel;

INSERT INTO public.operadores (nome, codigo, email, regiao, ativo)
SELECT 'CLXR', 'clxrxbf', 'clxrxbferrer@gmail.com', 'RJ', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.operadores WHERE lower(email) = 'clxrxbferrer@gmail.com'
);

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
