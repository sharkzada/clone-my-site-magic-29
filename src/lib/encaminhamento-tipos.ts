export type EncaminhamentoStatus = "pendente" | "emitido" | "cancelado";

export type Encaminhamento = {
  id: string;
  codigo: string;
  status: EncaminhamentoStatus;
  paciente_nome: string;
  paciente_sexo: string;
  paciente_cpf: string;
  data_emissao: string | null;
  texto_declaracao: string;
  medico_nome: string;
  medico_crm: string;
  medico_uf: string;
  especialidade: string;
  consultorio: string;
  endereco: string;
  telefone: string;
  cliente_id: string | null;
  conversa_id: string | null;
  emitido_em: string | null;
  created_at: string;
};

/** Texto padrão alinhado ao PDF de referência (editável no painel por paciente). */
export const TEXTO_DECLARACAO_PADRAO =
  "Declaro que a paciente supracitada esta em acompanhamento psiquiatrico. Tem apresentado risos imotivados, hipobulia e isolamento social, além de crises de ansiedade e inquietacao, necessitando de vigilancia constante. Portanto, indico a necessidade de permanecer em casa, cumprindo seus compromissos de forma remota pelos proximos 30 dias.\nHD: F29 pela CID-10.";

export const MEDICO_PADRAO = {
  medico_nome: "VERÔNICA HÜHNE DE VASCONCELLOS",
  medico_crm: "52-1106937",
  medico_uf: "RJ",
  especialidade: "PSIQUIATRIA - RQE nº 35823",
  consultorio: "",
  endereco: "Rua Marechal Raul de Albuquerque, 2, 705, Charitas, Niterói - RJ",
  telefone: "(21) 98826-0806",
};

/** Código fixo para prévia da tela de consulta (sem precisar gravar no banco). */
export const CODIGO_ENCAMINHAMENTO_DEMO = "CFMP-RM-DEMOTEST";

export function encaminhamentoDemo(): Encaminhamento {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    codigo: CODIGO_ENCAMINHAMENTO_DEMO,
    status: "emitido",
    paciente_nome: "Maria Eduarda Barbosa",
    paciente_sexo: "N",
    paciente_cpf: "12345678909",
    data_emissao: "2025-10-28",
    texto_declaracao: TEXTO_DECLARACAO_PADRAO,
    ...MEDICO_PADRAO,
    cliente_id: null,
    conversa_id: null,
    emitido_em: "2025-10-28T20:11:00.000Z",
    created_at: "2025-10-28T20:11:00.000Z",
  };
}

/** Gera código no formato CFMP-RM-XXXXXXXX */
export function gerarCodigoEncaminhamento() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  return `CFMP-RM-${s}`;
}

export function formatarDataBr(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${d}/${m}/${y}`;
}
