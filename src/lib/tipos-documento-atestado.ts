/** Tipos de documento gerados no fluxo personalizado (mesma estrutura do atestado). */
export const TIPOS_DOC_ATESTADO = [
  "ATESTADO MÉDICO",
  "ATESTADO ESCOLAR",
  "ATESTADO DE APTIDÃO FÍSICA",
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
    botaoNovo: "Novo documento",
    /** null = modal “Novo atestado”; senão abre Personalizado com esse título. */
    tituloPersonalizado: null as string | null,
  },
  {
    chave: "hist-atestado",
    rotulo: "Atestados",
    // Site (condição clínica) + personalizado "ATESTADO MÉDICO" — não os outros tipos.
    tipo: "__atestado__",
    tituloPainel: "Histórico · Atestados",
    botaoNovo: "Novo atestado",
    tituloPersonalizado: null as string | null,
  },
  {
    chave: "hist-escolar",
    rotulo: "Escolar",
    tipo: "ATESTADO ESCOLAR",
    tituloPainel: "Histórico · Atestado escolar",
    botaoNovo: "Novo atestado escolar",
    tituloPersonalizado: "ATESTADO ESCOLAR",
  },
  {
    chave: "hist-aptidao",
    rotulo: "Aptidão física",
    tipo: "ATESTADO DE APTIDÃO FÍSICA",
    tituloPainel: "Histórico · Atestado de aptidão física",
    botaoNovo: "Novo atestado de aptidão",
    tituloPersonalizado: "ATESTADO DE APTIDÃO FÍSICA",
  },
  {
    chave: "hist-declaracao",
    rotulo: "Declarações",
    tipo: "DECLARAÇÃO DE COMPARECIMENTO",
    tituloPainel: "Histórico · Declaração de comparecimento",
    botaoNovo: "Nova declaração",
    tituloPersonalizado: "DECLARAÇÃO DE COMPARECIMENTO",
  },
  {
    chave: "hist-acompanhamento",
    rotulo: "Acompanhamento",
    tipo: "ATESTADO DE ACOMPANHAMENTO",
    tituloPainel: "Histórico · Atestado de acompanhamento",
    botaoNovo: "Novo acompanhamento",
    tituloPersonalizado: "ATESTADO DE ACOMPANHAMENTO",
  },
  {
    chave: "hist-receita",
    rotulo: "Receitas",
    tipo: "RECEITA MÉDICA",
    tituloPainel: "Histórico · Receita médica",
    botaoNovo: "Nova receita",
    tituloPersonalizado: "RECEITA MÉDICA",
  },
  {
    chave: "hist-exame",
    rotulo: "Pedidos de exame",
    tipo: "PEDIDO DE EXAME",
    tituloPainel: "Histórico · Pedido de exame",
    botaoNovo: "Novo pedido de exame",
    tituloPersonalizado: "PEDIDO DE EXAME",
  },
  {
    chave: "hist-laudo",
    rotulo: "Laudos",
    tipo: "LAUDO MÉDICO",
    tituloPainel: "Histórico · Laudo médico",
    botaoNovo: "Novo laudo",
    tituloPersonalizado: "LAUDO MÉDICO",
  },
  {
    chave: "hist-relatorio",
    rotulo: "Relatórios",
    tipo: "RELATÓRIO MÉDICO",
    tituloPainel: "Histórico · Relatório médico",
    botaoNovo: "Novo relatório",
    tituloPersonalizado: "RELATÓRIO MÉDICO",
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

const SLUG_TIPO: Record<string, string> = {
  "ATESTADO MÉDICO": "atestado",
  "ATESTADO ESCOLAR": "atestado-escolar",
  "ATESTADO DE APTIDÃO FÍSICA": "atestado-aptidao-fisica",
  "DECLARAÇÃO DE COMPARECIMENTO": "declaracao-comparecimento",
  "ATESTADO DE ACOMPANHAMENTO": "atestado-acompanhamento",
  "RECEITA MÉDICA": "receita-medica",
  "PEDIDO DE EXAME": "pedido-de-exame",
  "LAUDO MÉDICO": "laudo-medico",
  "RELATÓRIO MÉDICO": "relatorio-medico",
};

/** Prefixo do nome do arquivo baixado (ex. pedido-de-exame-ana-clara-CFMP-….pdf). */
export function slugArquivoDocumento(tituloOuProblema: string | null | undefined): string {
  const p = principalTipoDocumento(tituloOuProblema);
  if (p && SLUG_TIPO[p]) return SLUG_TIPO[p];
  if (!p) return "documento";
  const slug = p
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return slug || "documento";
}

const ROTULO_TIPO: Record<string, string> = {
  "ATESTADO MÉDICO": "Atestado Médico",
  "ATESTADO ESCOLAR": "Atestado Escolar",
  "ATESTADO DE APTIDÃO FÍSICA": "Atestado de Aptidão Física",
  "DECLARAÇÃO DE COMPARECIMENTO": "Declaração de Comparecimento",
  "ATESTADO DE ACOMPANHAMENTO": "Atestado de Acompanhamento",
  "RECEITA MÉDICA": "Receita Médica",
  "PEDIDO DE EXAME": "Pedido de Exame",
  "LAUDO MÉDICO": "Laudo Médico",
  "RELATÓRIO MÉDICO": "Relatório Médico",
};

/** Rótulo amigável para tela de consulta / QR (ex. Pedido de Exame). */
export function rotuloTipoDocumento(tituloOuProblema: string | null | undefined): string {
  const p = resolverTituloDocumento(tituloOuProblema);
  return ROTULO_TIPO[p] ?? (p || "Documento");
}

/**
 * Resolve o título oficial do documento a partir de problema / título do modelo.
 * Prioriza tipos conhecidos (PEDIDO DE EXAME, RECEITA…) sobre o padrão de atestado.
 */
export function resolverTituloDocumento(
  ...candidatos: Array<string | null | undefined>
): string {
  for (const c of candidatos) {
    const p = principalTipoDocumento(c);
    if (p && ehTipoDocumentoConhecido(p)) return p;
  }
  for (const c of candidatos) {
    const t = String(c ?? "").trim();
    if (t) return principalTipoDocumento(t) || t;
  }
  return "ATESTADO MÉDICO";
}

/** Rótulo do campo de dias conforme o tipo (afastamento só no atestado clássico). */
export function rotuloCampoDias(tituloOuProblema: string | null | undefined): string {
  const p = resolverTituloDocumento(tituloOuProblema);
  if (p === "ATESTADO MÉDICO" || p === "ATESTADO ESCOLAR") return "Afastamento";
  if (p === "ATESTADO DE APTIDÃO FÍSICA") return "Validade";
  if (p === "DECLARAÇÃO DE COMPARECIMENTO" || p === "ATESTADO DE ACOMPANHAMENTO") return "Período";
  if (p === "RECEITA MÉDICA") return "Validade";
  if (p === "PEDIDO DE EXAME") return "Validade";
  return "Período";
}

/** Tipos personalizados que não entram na aba “Atestados” (site / ATESTADO MÉDICO). */
export const TIPOS_DOC_NAO_ATESTADO = [
  "ATESTADO ESCOLAR",
  "ATESTADO DE APTIDÃO FÍSICA",
  "DECLARAÇÃO DE COMPARECIMENTO",
  "ATESTADO DE ACOMPANHAMENTO",
  "RECEITA MÉDICA",
  "PEDIDO DE EXAME",
  "LAUDO MÉDICO",
  "RELATÓRIO MÉDICO",
] as const;

/** Filtra documento do histórico do paciente conforme a aba (mesmo critério do painel). */
export function documentoPertenceAbaHistorico(
  problema: string | null | undefined,
  chaveAba: AbaHistoricoChave,
): boolean {
  const aba = abaHistoricoPorChave(chaveAba);
  if (!aba || !aba.tipo) return true;
  const p = principalTipoDocumento(problema);
  if (aba.tipo === "__atestado__") {
    return !(TIPOS_DOC_NAO_ATESTADO as readonly string[]).includes(p);
  }
  return p === aba.tipo;
}

/** Título amigável na lista do paciente (tipo oficial ou condição clínica). */
export function rotuloListaDocumento(problema: string | null | undefined): string {
  const p = principalTipoDocumento(problema);
  if ((TIPOS_DOC_ATESTADO as readonly string[]).includes(p)) return rotuloTipoDocumento(p);
  return (problema?.trim() || "Atestado médico");
}
