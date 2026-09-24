CREATE TABLE public.conversas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_acesso text UNIQUE,
  cliente_id uuid UNIQUE,
  nome text NOT NULL DEFAULT 'Visitante',
  operador_codigo text,
  ultima_mensagem_em timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.conversas TO service_role;
ALTER TABLE public.conversas ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.mensagens_chat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id uuid NOT NULL REFERENCES public.conversas(id) ON DELETE CASCADE,
  autor text NOT NULL,
  autor_nome text,
  texto text NOT NULL,
  lida boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mensagens_chat TO service_role;
ALTER TABLE public.mensagens_chat ENABLE ROW LEVEL SECURITY;
CREATE INDEX mensagens_chat_conversa_idx ON public.mensagens_chat(conversa_id, created_at);