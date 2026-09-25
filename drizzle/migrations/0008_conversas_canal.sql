ALTER TABLE public.conversas ADD COLUMN IF NOT EXISTS canal text NOT NULL DEFAULT 'atestado' CHECK (canal IN ('atestado','suporte'));
ALTER TABLE public.conversas DROP CONSTRAINT IF EXISTS conversas_token_acesso_key;
ALTER TABLE public.conversas DROP CONSTRAINT IF EXISTS conversas_cliente_id_key;
DROP INDEX IF EXISTS public.conversas_token_acesso_key;
DROP INDEX IF EXISTS public.conversas_cliente_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS conversas_token_canal_key ON public.conversas (token_acesso, canal);
CREATE UNIQUE INDEX IF NOT EXISTS conversas_cliente_canal_key ON public.conversas (cliente_id, canal);