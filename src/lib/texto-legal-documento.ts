/**
 * Rodapé legal por tipo de documento — assinatura e leis específicas de cada um.
 * ICP-Brasil (MP 2.200-2/2001) só entra quando há assinatura digital;
 * a norma de conteúdo muda conforme o tipo (CFM 2.381/2024 Art. 4º e correlatas).
 */

export type TextoLegalDocumento = {
  rotulo: string;
  /** Frase completa: tipo + médico + data + leis daquele tipo. */
  assinatura: (medico: string, dataHora: string) => string;
  /** Segundo parágrafo (CID / natureza / autorização). */
  complemento: string;
};

function principalDoTitulo(titulo: string): string {
  return (titulo.split(" + ")[0] ?? titulo).trim().toUpperCase() || "ATESTADO MÉDICO";
}

function assinar(rotulo: string, medico: string, dataHora: string, leis: string) {
  return `${rotulo} assinado digitalmente por ${medico} em ${dataHora}, ${leis}.`;
}

const TEXTOS: Record<string, TextoLegalDocumento> = {
  "ATESTADO MÉDICO": {
    rotulo: "Atestado médico",
    assinatura: (m, d) =>
      assinar(
        "Atestado médico",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso I, e Art. 5º)",
      ),
    complemento:
      "A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante legal), conforme Art. 5º, §§ 3º e 4º, da Resolução CFM nº 2.381/2024.",
  },

  "DECLARAÇÃO DE COMPARECIMENTO": {
    rotulo: "Declaração de comparecimento",
    assinatura: (m, d) =>
      assinar(
        "Declaração de comparecimento",
        m,
        d,
        "conforme MP nº 2.200-2/2001 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso III)",
      ),
    complemento:
      "Comprova comparecimento sem recomendação de afastamento do trabalho, nos termos do Art. 4º, inciso III, da Resolução CFM nº 2.381/2024.",
  },

  "ATESTADO DE ACOMPANHAMENTO": {
    rotulo: "Atestado de acompanhamento",
    assinatura: (m, d) =>
      assinar(
        "Atestado de acompanhamento",
        m,
        d,
        "conforme MP nº 2.200-2/2001 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso II)",
      ),
    complemento:
      "Confirma a presença do acompanhante em consulta ou procedimento, com data e período consignados, conforme Art. 4º, inciso II, da Resolução CFM nº 2.381/2024.",
  },

  "RECEITA MÉDICA": {
    rotulo: "Receita médica",
    assinatura: (m, d) =>
      assinar(
        "Receita médica",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021, Lei nº 5.991/1973 e Portaria SVS/MS nº 344/1998",
      ),
    complemento:
      "Prescrição eletrônica com assinatura digital ICP-Brasil. Medicamentos de controle especial observam ainda as listas e exigências da Portaria SVS/MS nº 344/1998 e normas da Anvisa.",
  },

  "PEDIDO DE EXAME": {
    rotulo: "Pedido de exame",
    assinatura: (m, d) =>
      assinar(
        "Pedido de exame",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso XII)",
      ),
    complemento:
      "Solicitação de exames com descrição e indicação clínica, nos termos do Art. 4º, inciso XII, da Resolução CFM nº 2.381/2024.",
  },

  "SOLICITAÇÃO DE EXAME": {
    rotulo: "Solicitação de exame",
    assinatura: (m, d) =>
      assinar(
        "Solicitação de exame",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso XII)",
      ),
    complemento:
      "Solicitação de exames com descrição e indicação clínica, nos termos do Art. 4º, inciso XII, da Resolução CFM nº 2.381/2024.",
  },

  "LAUDO MÉDICO": {
    rotulo: "Laudo médico",
    assinatura: (m, d) =>
      assinar(
        "Laudo médico",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso XI)",
      ),
    complemento:
      "Descrição e conclusão sobre exame complementar, com datas de realização e emissão, conforme Art. 4º, inciso XI, da Resolução CFM nº 2.381/2024.",
  },

  "RELATÓRIO MÉDICO": {
    rotulo: "Relatório médico",
    assinatura: (m, d) =>
      assinar(
        "Relatório médico",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso VII)",
      ),
    complemento:
      "Relatório circunstanciado nos termos do Art. 4º, inciso VII, da Resolução CFM nº 2.381/2024. Diagnóstico (CID), quando houver, somente com autorização expressa do paciente ou representante legal.",
  },

  "ENCAMINHAMENTO MÉDICO": {
    rotulo: "Encaminhamento médico",
    assinatura: (m, d) =>
      assinar(
        "Encaminhamento médico",
        m,
        d,
        "conforme MP nº 2.200-2/2001, Resolução CFM nº 2.299/2021 e Resolução CFM nº 2.381/2024 (Art. 4º, inciso XIV)",
      ),
    complemento:
      "Encaminhamento a profissional especializado, observado o Art. 4º, inciso XIV, da Resolução CFM nº 2.381/2024 (demais documentos médicos).",
  },
};

/** Resolve o bloco legal a partir do título / tipo impresso no documento. */
export function textoLegalDocumento(tituloOuTipo: string): TextoLegalDocumento {
  const p = principalDoTitulo(tituloOuTipo);
  if (TEXTOS[p]) return TEXTOS[p]!;
  if (/DECLARA/.test(p)) return TEXTOS["DECLARAÇÃO DE COMPARECIMENTO"]!;
  if (/ACOMPANH/.test(p)) return TEXTOS["ATESTADO DE ACOMPANHAMENTO"]!;
  if (/RECEITA|PRESCRI/.test(p)) return TEXTOS["RECEITA MÉDICA"]!;
  if (/EXAME/.test(p)) return TEXTOS["PEDIDO DE EXAME"]!;
  if (/LAUDO/.test(p)) return TEXTOS["LAUDO MÉDICO"]!;
  if (/RELAT[ÓO]RIO/.test(p)) return TEXTOS["RELATÓRIO MÉDICO"]!;
  if (/ENCAMINH/.test(p)) return TEXTOS["ENCAMINHAMENTO MÉDICO"]!;
  if (/ATESTADO/.test(p)) return TEXTOS["ATESTADO MÉDICO"]!;
  return TEXTOS["ATESTADO MÉDICO"]!;
}
