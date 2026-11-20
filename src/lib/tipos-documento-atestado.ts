/** Tipos de documento gerados no fluxo personalizado (mesma estrutura do atestado). */
export const TIPOS_DOC_ATESTADO = [
  "ATESTADO MÉDICO",
  "DECLARAÇÃO DE COMPARECIMENTO",
  "ATESTADO DE ACOMPANHAMENTO",
  "RECEITA MÉDICA",
  "PEDIDO DE EXAME",
  "LAUDO MÉDICO",
  "RELATÓRIO MÉDICO",
] as const;

export type TipoDocAtestado = (typeof TIPOS_DOC_ATESTADO)[number];

/** Abas do painel: uma por tipo + “Todos”. */
export const ABAS_HISTORICO_DOC = [
  {
    chave: "hist-todos",
    rotulo: "Todos docs",
    tipo: null as string | null,
    tituloPainel: "Histórico de documentos",
  },
  {
    chave: "hist-atestado",
    rotulo: "Atestados",
    // Site (condição clínica) + personalizado "ATESTADO MÉDICO" — não os outros tipos.
    tipo: "__atestado__",
    tituloPainel: "Histórico · Atestados",
  },
  {
    chave: "hist-declaracao",
    rotulo: "Declarações",
    tipo: "DECLARAÇÃO DE COMPARECIMENTO",
    tituloPainel: "Histórico · Declaração de comparecimento",
  },
  {
    chave: "hist-acompanhamento",
    rotulo: "Acompanhamento",
    tipo: "ATESTADO DE ACOMPANHAMENTO",
    tituloPainel: "Histórico · Atestado de acompanhamento",
  },
  {
    chave: "hist-receita",
    rotulo: "Receitas",
    tipo: "RECEITA MÉDICA",
    tituloPainel: "Histórico · Receita médica",
  },
  {
    chave: "hist-exame",
    rotulo: "Pedidos de exame",
    tipo: "PEDIDO DE EXAME",
    tituloPainel: "Histórico · Pedido de exame",
  },
  {
    chave: "hist-laudo",
    rotulo: "Laudos",
    tipo: "LAUDO MÉDICO",
    tituloPainel: "Histórico · Laudo médico",
  },
  {
    chave: "hist-relatorio",
    rotulo: "Relatórios",
    tipo: "RELATÓRIO MÉDICO",
    tituloPainel: "Histórico · Relatório médico",
  },
] as const;

export type AbaHistoricoChave = (typeof ABAS_HISTORICO_DOC)[number]["chave"];

export function abaHistoricoPorChave(chave: string) {
  return ABAS_HISTORICO_DOC.find((a) => a.chave === chave) ?? null;
}

export function ehAbaHistorico(chave: string): chave is AbaHistoricoChave {
  return ABAS_HISTORICO_DOC.some((a) => a.chave === chave);
}

export function principalTipoDocumento(problemaOuTitulo: string | null | undefined): string {
  return (String(problemaOuTitulo ?? "").split(" + ")[0] ?? "").trim().toUpperCase();
}

export function ehTipoDocumentoConhecido(problema: string | null | undefined): boolean {
  const p = principalTipoDocumento(problema);
  return (TIPOS_DOC_ATESTADO as readonly string[]).includes(p);
}
