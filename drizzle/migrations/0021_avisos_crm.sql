-- Avisos CRM: admin publica (imagem + título + descrição); paciente vê na área da conta.
CREATE TABLE IF NOT EXISTS public.avisos_crm (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  descricao text NOT NULL DEFAULT '',
  imagem text,
  ativo boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS avisos_crm_ativo_idx
  ON public.avisos_crm (ativo, created_at DESC);

CREATE TABLE IF NOT EXISTS public.avisos_crm_lidos (
  aviso_id uuid NOT NULL REFERENCES public.avisos_crm(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  lido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (aviso_id, user_id)
);

CREATE INDEX IF NOT EXISTS avisos_crm_lidos_user_idx
  ON public.avisos_crm_lidos (user_id, lido_em DESC);

ALTER TABLE public.avisos_crm ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avisos_crm_lidos ENABLE ROW LEVEL SECURITY;
