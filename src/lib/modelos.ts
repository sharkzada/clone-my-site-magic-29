import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ehLogoMatrizCatalogo, logoHospital, matrizHospital } from "@/lib/hospitais";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";

/** Força a médica padrão (Verônica) em qualquer modelo de atestado. */
function comMedicoPadrao(m: ModeloAtestado): ModeloAtestado {
  return {
    ...m,
    medico_nome: MEDICO_PADRAO.medico_nome,
    medico_crm: MEDICO_PADRAO.medico_crm,
    medico_uf: MEDICO_PADRAO.medico_uf,
  };
}

export type ModeloAtestado = {
  id: string;
  nome: string;
  padrao: boolean;
  titulo: string;
  mostrar_instituicao: boolean;
  texto_corpo: string;
  rotulo_cid: string;
  texto_local: string;
  mostrar_qr: boolean;
  qr_titulo: string;
  qr_passos: string[];
  nota_rodape: string;
  marca_texto: string;
  texto_codigo: string;
  mostrar_codigo: boolean;
  hospital_nome: string;
  logo_url: string;
  medico_nome: string;
  medico_crm: string;
  medico_uf: string;
  assinatura_url: string;
  mostrar_assinatura: boolean;
  regiao: string;
  ordem: number;
  visivel: boolean;
};

/** Corpo padrão do atestado de afastamento (também usado como referência). */
export const TEXTO_CORPO_ATESTADO =
  "Atesto que atendi nesta data o(a) Sr(a) {paciente}, portador do CPF {cpf}, sendo necessário seu afastamento do local de trabalho por {dias} ({dias_extenso}) dia(s), a partir de {inicio}, tendo como causa do atendimento o código abaixo:";

/** Texto principal do documento conforme o tipo escolhido (título ou nome da matriz). */
export function textoCorpoPorTitulo(titulo: string): string {
  const p = (titulo.split(" + ")[0] ?? titulo).trim().toUpperCase();

  if (/PISCINA|SAUNA/.test(p)) {
    return "Atesto para os devidos fins que {paciente}, CPF nº {cpf} foi por mim examinado e avaliado, encontrando-se em pleno estado de saúde, apto à frequentar piscina e sauna comunitárias, sem restrições.";
  }

  if (/ESCOLAR/.test(p)) {
    return "Atesto que atendi nesta data o(a) aluno(a) {paciente}, portador(a) do CPF {cpf}, com início de atendimento às {hora_entrada}, sendo necessário seu afastamento das atividades acadêmicas/escolares por {dias} ({dias_extenso}) dia(s), a partir de {inicio}, tendo como causa do atendimento o código abaixo:";
  }

  if (/APTID[AÃ]O\s+F[IÍ]SICA|APTIDAO\s+FISICA/.test(p)) {
    return "Atesto que examinei nesta data o(a) paciente {paciente}, portador(a) do CPF {cpf}, encontrando-se o(a) mesmo(a) APTO(A) para a prática de atividades físicas regulares, não apresentando, no momento do exame clínico, contraindicações médicas para tal finalidade.";
  }

  if (/ACOMPANH/.test(p)) {
    return [
      "Declaro, para os devidos fins, que o(a) Sr.(a) {paciente}, portador(a) do CPF {cpf}, acompanhou o(a) paciente {acompanhado}, portador(a) do CPF {acompanhado_cpf}, durante atendimento médico realizado no dia {inicio}.",
      "",
      "Declaro, ainda, que a presença do(a) acompanhante se fez necessária durante o período de realização da consulta e para os cuidados relacionados ao acompanhamento imediato.",
    ].join("\n");
  }

  // Antes do DECLARA genérico — corpo específico da declaração médica (cirurgia + repouso).
  if (/DECLARA/.test(p) && /M[ÉE]DICA/.test(p)) {
    return [
      "Declaro, para os devidos fins, que a paciente {paciente}, portador do CPF {cpf}, será submetida a procedimento cirúrgico no dia {inicio}, necessitando de 04 (quatro) dias de repouso pós-operatório, a contar da data do procedimento.",
      "",
      "Durante o período indicado, recomenda-se afastamento de suas atividades habituais, conforme avaliação médica.",
    ].join("\n");
  }

  if (/DECLARA/.test(p)) {
    return "Declaro que o(a) Sr(a) {paciente}, portador do CPF {cpf}, compareceu a este estabelecimento de saúde na data de {inicio}, pelo período de {dias} ({dias_extenso}) dia(s), para atendimento médico, sem recomendação de afastamento do trabalho.";
  }
  if (/RECEITA|PRESCRI/.test(p)) {
    return "Prescrevo ao(à) paciente {paciente}, portador do CPF {cpf}, os medicamentos e orientações terapêuticas descritos abaixo, com validade a partir de {inicio}:";
  }
  if (/EXAME/.test(p)) {
    return "Solicito ao(à) paciente {paciente}, portador do CPF {cpf}, a realização dos exames abaixo relacionados, com indicação clínica a partir de {inicio}:";
  }
  if (/LAUDO/.test(p)) {
    return "Laudo médico referente ao(à) paciente {paciente}, portador do CPF {cpf}. Exame realizado em {inicio}. Segue descrição e conclusão:";
  }
  if (/RELAT[ÓO]RIO/.test(p)) {
    return "Relatório médico referente ao(à) paciente {paciente}, portador do CPF {cpf}, em acompanhamento desde {inicio}. Segue resumo clínico:";
  }
  if (/ENCAMINH/.test(p)) {
    return "Encaminho o(a) paciente {paciente}, portador do CPF {cpf}, para avaliação especializada, a partir de {inicio}, conforme indicação clínica abaixo:";
  }
  return TEXTO_CORPO_ATESTADO;
}

/** True quando o nome/título da matriz tem corpo específico (não o atestado genérico). */
export function temCorpoMatrizEspecifico(chave: string): boolean {
  const p = (chave.split(" + ")[0] ?? chave).trim().toUpperCase();
  return /PISCINA|SAUNA|ESCOLAR|APTID[AÃ]O|APTIDAO|ACOMPANH|DECLARA|RECEITA|PRESCRI|EXAME|LAUDO|RELAT[ÓO]RIO|ENCAMINH/.test(p);
}

/** Aptidão física / piscina: não exibe CID (atesta saúde, não doença). */
export function documentoSemCid(titulo: string | null | undefined): boolean {
  const p = String(titulo ?? "").toUpperCase();
  return /APTID[AÃ]O\s+F[IÍ]SICA|APTIDAO\s+FISICA|PISCINA|SAUNA/.test(p);
}

/** True só se ainda for exatamente o template genérico (não foi personalizado). */
export function ehTextoCorpoAtestadoPadrao(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  if (!t) return true;
  // Comparação exata — se o médico acrescentou anotações, mantém o texto.
  return t === TEXTO_CORPO_ATESTADO.trim();
}

export const MODELO_PADRAO: ModeloAtestado = {
  id: "padrao",
  nome: "Modelo padrão",
  padrao: true,
  titulo: "ATESTADO MÉDICO",
  mostrar_instituicao: true,
  texto_corpo: TEXTO_CORPO_ATESTADO,
  rotulo_cid: "CID 10 - {cid}",
  texto_local: "{cidade}{estado}, {data_extenso}.",
  mostrar_qr: true,
  qr_titulo: "Você sabia que pode validar esse mesmo Atestado no seu celular?",
  qr_passos: [
    "Escaneie o QRCODE",
    'Se solicitado, clique em "Validar documento"',
    "Confira se as informações batem com o atestado apresentado",
    "Verifique a assinatura e se os dados correspondem ao documento.",
  ],
  nota_rodape:
    "NOTA: ESTE ATESTADO É VÁLIDO PARA FINALIDADES PREVISTAS NO ARTIGO 27 DE CLIPS, APROVADA PELO DECRETO Nº 89.312 DE 23/01/84, E SERÁ EXPEDIDO PARA JUSTIFICATIVA DE 1 A 15 DIAS DE AFASTAMENTO DO TRABALHO.",
  marca_texto: "PRÉVIA DO SEU ATESTADO",
  texto_codigo: "Código: {codigo}",
  mostrar_codigo: true,
  hospital_nome: "",
  logo_url: "",
  medico_nome: MEDICO_PADRAO.medico_nome,
  medico_crm: MEDICO_PADRAO.medico_crm,
  medico_uf: MEDICO_PADRAO.medico_uf,
  assinatura_url: "",
  mostrar_assinatura: true,
  regiao: "RJ",
  ordem: 0,
  visivel: true,
};

/** Local/data no rodapé — acompanhamento usa Cidade/UF. */
export const TEXTO_LOCAL_ACOMPANHAMENTO = "{cidade}/{uf}, {data_extenso}";
export const TEXTO_LOCAL_PADRAO = "{cidade}{estado}, {data_extenso}.";

export function textoLocalPorTitulo(titulo: string): string {
  return /acompanh/i.test(titulo) ? TEXTO_LOCAL_ACOMPANHAMENTO : TEXTO_LOCAL_PADRAO;
}

export function ehDocumentoAcompanhamento(titulo: string | null | undefined): boolean {
  return /acompanh/i.test(String(titulo ?? ""));
}

/** Lê nome/CPF do paciente acompanhado gravados em extras. */
export function lerAcompanhadoExtras(extras: string[] | null | undefined): {
  nome: string;
  cpf: string;
} {
  let nome = "";
  let cpf = "";
  for (const bruto of extras ?? []) {
    const e = String(bruto ?? "").trim();
    const lower = e.toLowerCase();
    if (lower.startsWith("acompanhado:")) nome = e.slice("acompanhado:".length).trim();
    if (lower.startsWith("acomp_cpf:")) cpf = e.slice("acomp_cpf:".length).replace(/\D/g, "");
  }
  return { nome, cpf };
}

/** Atualiza tags de acompanhado nos extras (mantém o restante). */
export function comExtrasAcompanhado(
  extras: string[] | null | undefined,
  nome: string,
  cpf: string,
): string[] {
  const base = (extras ?? []).filter((e) => {
    const lower = String(e ?? "")
      .trim()
      .toLowerCase();
    return !lower.startsWith("acompanhado:") && !lower.startsWith("acomp_cpf:");
  });
  const n = nome.trim().slice(0, 120);
  const c = cpf.replace(/\D/g, "").slice(0, 11);
  if (n) base.push(`acompanhado:${n}`.slice(0, 140));
  if (c) base.push(`acomp_cpf:${c}`.slice(0, 40));
  return base.slice(0, 12);
}

export const PLACEHOLDERS: { chave: string; descricao: string }[] = [
  { chave: "{paciente}", descricao: "Nome (acompanhante no doc. de acompanhamento)" },
  { chave: "{cpf}", descricao: "CPF formatado" },
  { chave: "{acompanhado}", descricao: "Paciente que foi acompanhado" },
  { chave: "{acompanhado_cpf}", descricao: "CPF de quem foi acompanhado" },
  { chave: "{dias}", descricao: "Quantidade de dias" },
  { chave: "{dias_extenso}", descricao: "Dias por extenso" },
  { chave: "{hora_entrada}", descricao: "Horário de início do atendimento" },
  { chave: "{inicio}", descricao: "Data de início" },
  { chave: "{cidade}", descricao: "Cidade" },
  { chave: "{estado}", descricao: "UF (com traço)" },
  { chave: "{uf}", descricao: "UF (só a sigla)" },
  { chave: "{data_extenso}", descricao: "Data de emissão por extenso" },
  { chave: "{hospital}", descricao: "Instituição" },
  { chave: "{medico}", descricao: "Nome do médico" },
  { chave: "{crm}", descricao: "CRM" },
  { chave: "{cid}", descricao: "Código CID" },
  { chave: "{codigo}", descricao: "Código de validação" },
];

export function preencher(texto: string, valores: Record<string, string>) {
  return texto.replace(/\{(\w+)\}/g, (todo, chave: string) => valores[chave] ?? todo);
}

export function normalizarModelo(bruto: Partial<ModeloAtestado> | null | undefined) {
  if (!bruto) return MODELO_PADRAO;
  return {
    ...MODELO_PADRAO,
    ...bruto,
    qr_passos: bruto.qr_passos?.length ? bruto.qr_passos : MODELO_PADRAO.qr_passos,
  } as ModeloAtestado;
}

const cachePorId = new Map<string, ModeloAtestado>();

/** Invalida o cache de um modelo (após editar rodapé/texto no painel). */
export function invalidarCacheModelo(id?: string | null) {
  if (!id) {
    cachePorId.clear();
    return;
  }
  cachePorId.delete(id);
}

/**
 * Matriz oficial de cada hospital: mesmo corpo do documento padrão,
 * já com a logo e o nome da instituição escolhida no formulário.
 */
export function matrizDoHospital(hospital: string | null | undefined): ModeloAtestado | null {
  const matriz = matrizHospital(hospital);
  if (!matriz) return null;
  return {
    ...MODELO_PADRAO,
    id: `matriz-${matriz.nome}`,
    nome: `Matriz ${matriz.rotulo}`,
    hospital_nome: matriz.rotulo,
    logo_url: matriz.logo,
  };
}

/**
 * Modelo usado para renderizar um documento.
 * Prioridade: modelo explícito > matriz do hospital escolhido > matriz original.
 * Se o atestado trocou de hospital (ex.: Amil → UPA), a matriz do pedido manda
 * em logo/nome — não fica preso ao hospital antigo gravado no modelo.
 * Com override (prévia ao vivo), não força Verônica — respeita o que está no formulário.
 */
export function useModeloAtestado(override?: ModeloAtestado, hospital?: string | null) {
  const hospitalPedido = hospital?.trim() || "";
  // Sem instituição no pedido: não herda logo/nome do modelo antigo (ex.: SUS).
  if (!hospitalPedido) {
    const base = override ?? MODELO_PADRAO;
    const limpo: ModeloAtestado = { ...base, hospital_nome: "", logo_url: "" };
    return override ? limpo : comMedicoPadrao(limpo);
  }
  const matrizPedido = matrizDoHospital(hospitalPedido);
  const hospitalNome = hospitalPedido || override?.hospital_nome?.trim() || "";
  const matriz = matrizPedido ?? matrizDoHospital(hospitalNome);
  const base = override ?? matriz ?? MODELO_PADRAO;
  const logoRede = logoHospital(hospitalPedido);
  const logoBase = String(base.logo_url ?? "").trim();
  // Instituição personalizada: NÃO herda logo de matriz antiga (ex. São Camilo).
  // Só mantém logo do override se for upload próprio (não é asset do catálogo).
  const logoFinal = (
    matrizPedido?.logo_url ||
    logoRede ||
    (logoBase && !ehLogoMatrizCatalogo(logoBase) ? logoBase : "") ||
    ""
  ).trim();
  const mesclado: ModeloAtestado = {
    ...base,
    hospital_nome: (
      matrizPedido?.hospital_nome ||
      hospitalPedido ||
      base.hospital_nome ||
      matriz?.hospital_nome ||
      ""
    ).trim(),
    logo_url: logoFinal,
  };
  return override ? mesclado : comMedicoPadrao(mesclado);
}

/**
 * Carrega um modelo específico pelo id (documentos criados a partir de uma matriz).
 * @param revisao — incremente após Editar para forçar refetch mesmo com o mesmo id.
 */
export function useModeloPorId(id?: string | null, revisao = 0) {
  const [modelo, setModelo] = useState<ModeloAtestado | undefined>(
    id ? cachePorId.get(id) : undefined,
  );

  useEffect(() => {
    if (!id) {
      setModelo(undefined);
      return;
    }
    // Cache só pra pintar na hora; sempre refetch (rodapé/logo mudam no Editar).
    const emCache = cachePorId.get(id);
    if (emCache) setModelo(emCache);
    let ativo = true;
    void supabase
      .from("modelos_atestado")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        if (!ativo || !data) return;
        const m = comMedicoPadrao(normalizarModelo(data as unknown as Partial<ModeloAtestado>));
        cachePorId.set(id, m);
        setModelo(m);
      });
    return () => {
      ativo = false;
    };
  }, [id, revisao]);

  return modelo;
}

