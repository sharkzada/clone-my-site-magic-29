-- Encaminhamentos / relatórios médicos (consulta pública estilo CFMP)
CREATE TABLE IF NOT EXISTS public.encaminhamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'emitido', 'cancelado')),
  paciente_nome text NOT NULL DEFAULT '',
  paciente_sexo text NOT NULL DEFAULT '',
  paciente_cpf text NOT NULL DEFAULT '',
  data_emissao date,
  texto_declaracao text NOT NULL DEFAULT '',
  medico_nome text NOT NULL DEFAULT 'VERÔNICA HÜHNE DE VASCONCELLOS',
  medico_crm text NOT NULL DEFAULT '52-1106937',
  medico_uf text NOT NULL DEFAULT 'RJ',
  especialidade text NOT NULL DEFAULT 'PSIQUIATRIA - RQE nº 35823',
  consultorio text NOT NULL DEFAULT '',
  endereco text NOT NULL DEFAULT 'Rua Marechal Raul de Albuquerque, 2, 705, Charitas, Niterói - RJ',
  telefone text NOT NULL DEFAULT '(21) 98826-0806',
  cliente_id uuid REFERENCES public.clientes(user_id) ON DELETE SET NULL,
  conversa_id uuid,
  emitido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS encaminhamentos_status_idx ON public.encaminhamentos (status, created_at DESC);
CREATE INDEX IF NOT EXISTS encaminhamentos_cliente_idx ON public.encaminhamentos (cliente_id);

ALTER TABLE public.encaminhamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "equipe le encaminhamentos"
  ON public.encaminhamentos FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE POLICY "cliente le proprios encaminhamentos"
  ON public.encaminhamentos FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

GRANT SELECT ON public.encaminhamentos TO authenticated;
GRANT ALL ON public.encaminhamentos TO service_role;

DROP TRIGGER IF EXISTS encaminhamentos_updated_at ON public.encaminhamentos;
CREATE TRIGGER encaminhamentos_updated_at
  BEFORE UPDATE ON public.encaminhamentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Canal de chat para encaminhamento
ALTER TABLE public.conversas DROP CONSTRAINT IF EXISTS conversas_canal_check;
ALTER TABLE public.conversas
  ADD CONSTRAINT conversas_canal_check
  CHECK (canal IN ('atestado', 'suporte', 'encaminhamento'));

ALTER TABLE public.conversas
  ADD COLUMN IF NOT EXISTS encaminhamento_id uuid REFERENCES public.encaminhamentos(id) ON DELETE SET NULL;
