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

/** Abas/filtros do histórico admin. */
export const FILTROS_HISTORICO_DOC: { id: string; rotulo: string; tipo: string | null }[] = [
  { id: "todos", rotulo: "Todos", tipo: null },
  { id: "site", rotulo: "Do site", tipo: "__site__" },
  ...TIPOS_DOC_ATESTADO.map((t) => ({
    id: t.toLowerCase().replace(/\s+/g, "-"),
    rotulo: t
      .replace("ATESTADO MÉDICO", "Atestado")
      .replace("DECLARAÇÃO DE COMPARECIMENTO", "Declaração")
      .replace("ATESTADO DE ACOMPANHAMENTO", "Acompanhamento")
      .replace("RECEITA MÉDICA", "Receita")
      .replace("PEDIDO DE EXAME", "Exame")
      .replace("LAUDO MÉDICO", "Laudo")
      .replace("RELATÓRIO MÉDICO", "Relatório"),
    tipo: t,
  })),
];

export function principalTipoDocumento(problemaOuTitulo: string | null | undefined): string {
  return (String(problemaOuTitulo ?? "").split(" + ")[0] ?? "").trim().toUpperCase();
}

export function ehTipoDocumentoConhecido(problema: string | null | undefined): boolean {
  const p = principalTipoDocumento(problema);
  return (TIPOS_DOC_ATESTADO as readonly string[]).includes(p);
}
