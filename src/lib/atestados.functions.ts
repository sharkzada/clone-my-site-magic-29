import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import {
  clienteAdmin,
  codigoEscopoOperador,
  codigosEscopoOperador,
  codigosEscopoParaFiltro,
  exigirEquipe,
  garantirAtestadoDoEscopo,
  papeisDoUsuario,
} from "./atestados.server";
import {
  ehCodigoCfmpAtestado,
  gerarCodigoAtestado,
  promoverCodigoAtestado,
} from "./codigo-documento";
import { cpfValido } from "./formato";
import { ADICIONAIS_PADRAO, PRECOS_PADRAO } from "./site-config";

/** Calcula o valor oficial no servidor (ignora valor enviado pelo navegador). */
async function calcularValorServidor(
  supabase: Awaited<ReturnType<typeof clienteAdmin>>,
  dias: number,
  extras: string[],
): Promise<number> {
  const [{ data: precosDb }, { data: adicionaisDb }] = await Promise.all([
    supabase.from("precos_dias").select("dias,preco").eq("visivel", true),
    supabase.from("adicionais").select("chave,preco").eq("visivel", true),
  ]);
  const porDia = new Map(
    PRECOS_PADRAO.map((p) => [p.dias, p.preco] as const),
  );
  for (const p of precosDb ?? []) {
    const d = Number((p as { dias: number }).dias);
    const preco = Number((p as { preco: number }).preco);
    if (Number.isFinite(d) && d >= 1 && d <= 30 && Number.isFinite(preco)) {
      porDia.set(d, preco);
    }
  }
  const base = porDia.get(dias) ?? 39.9;

  const listaAdicionais = (adicionaisDb ?? []).length
    ? (adicionaisDb as { chave: string; preco: number }[])
        .filter((a) => a.chave !== "cid" && a.chave !== "qr")
        .map((a) => ({ chave: a.chave, preco: Number(a.preco) }))
    : ADICIONAIS_PADRAO.filter((a) => a.chave !== "cid" && a.chave !== "qr").map((a) => ({
        chave: a.chave,
        preco: a.preco,
      }));
  const extrasUnicos = [...new Set(extras.filter((e) => e !== "cid" && e !== "qr"))];
  const somaExtras = extrasUnicos.reduce(
    (acc, ch) => acc + (listaAdicionais.find((a) => a.chave === ch)?.preco ?? 0),
    0,
  );
  return Math.round((base + somaExtras) * 100) / 100;
}

type ModeloLinha = Database["public"]["Tables"]["modelos_atestado"]["Row"];

type NovoAtestado = {
  paciente_nome: string;
  cpf?: string;
  nascimento?: string;
  endereco?: string;
  cep?: string;
  emitido_em?: string;
  email?: string;
  telefone: string;
  cidade?: string;
  estado?: string;
  problema?: string;
  diagnostico_previo?: string;
  sintomas?: string[];
  detalhes?: string;
  inicio_sintomas?: string;
  dias?: number;
  hospital?: string;
  extras?: string[];
  valor?: number;
  cid?: string;
  modelo_id?: string | null;
  operador_codigo?: string | null;
  regiao?: string;
  medico_nome?: string;
  medico_crm?: string;
  medico_uf?: string;
  texto_corpo?: string;
  texto_local?: string;
  nota_rodape?: string;
};


export const criarAtestado = createServerFn({ method: "POST" })
  .inputValidator((input: NovoAtestado) => {
    const limpo = (v: unknown, max: number) => {
      if (typeof v !== "string") return undefined;
      const t = v.trim().slice(0, max);
      return t === "" ? undefined : t;
    };
    const nome = limpo(input.paciente_nome, 120);
    const telefone = limpo(input.telefone, 30);
    const cpf = limpo(input.cpf, 20);
    if (!nome) throw new Error("Informe o nome completo.");
    if (!telefone) throw new Error("Informe o telefone.");
    if (cpf && !cpfValido(cpf)) throw new Error("CPF inválido. Verifique os números digitados.");
    return {
      paciente_nome: nome,
      cpf: cpf ?? null,
      nascimento: limpo(input.nascimento, 10) ?? null,
      endereco: limpo(input.endereco, 200) ?? null,
      cep: limpo(input.cep, 12) ?? null,
      emitido_em: (() => {
        const manual = limpo(input.emitido_em, 30);
        if (!manual) return new Date().toISOString();
        const d = new Date(manual);
        return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
      })(),
      email: limpo(input.email, 120) ?? null,
      telefone,
      cidade: limpo(input.cidade, 80) ?? null,
      estado: limpo(input.estado, 2) ?? null,
      problema: limpo(input.problema, 80) ?? null,
      diagnostico_previo: limpo(input.diagnostico_previo, 20) ?? null,
      sintomas: (input.sintomas ?? []).slice(0, 30).map((s) => String(s).slice(0, 80)),
      detalhes: limpo(input.detalhes, 1000) ?? null,
      inicio_sintomas: limpo(input.inicio_sintomas, 10) ?? null,
      dias: Math.min(30, Math.max(1, Number(input.dias) || 1)),
      hospital: limpo(input.hospital, 120) ?? null,
      extras: (input.extras ?? []).slice(0, 10).map((s) => String(s).slice(0, 40)),
      valor: Math.min(9999, Math.max(0, Number(input.valor) || 0)),
      cid: limpo(input.cid, 12) ?? null,
      modelo_id: limpo(input.modelo_id ?? undefined, 40) ?? null,
      operador_codigo: limpo(input.operador_codigo ?? undefined, 24)?.toLowerCase() ?? null,
      regiao: (limpo(input.regiao, 2) ?? "SP").toUpperCase(),
      medico_nome: limpo(input.medico_nome, 120) ?? null,
      medico_crm: limpo(input.medico_crm, 30) ?? null,
      medico_uf: limpo(input.medico_uf, 2)?.toUpperCase() ?? null,
      texto_corpo: limpo(input.texto_corpo, 4000) ?? null,
      texto_local: typeof input.texto_local === "string" ? input.texto_local.slice(0, 500) : undefined,
      nota_rodape: typeof input.nota_rodape === "string" ? input.nota_rodape.slice(0, 2000) : undefined,
    };
  })
  .handler(async ({ data }) => {
    const supabase = await clienteAdmin();
    // Preço sempre calculado no servidor — impede manipulação de valor no navegador.
    const valorOficial = await calcularValorServidor(supabase, data.dias, data.extras);
    const { texto_local: textoLocalIn, nota_rodape: notaRodapeIn, ...dadosAtestado } = data;
    const registro = { ...dadosAtestado, valor: valorOficial } as Record<string, unknown>;
    // Equipe logada (admin ou operador): vincula ao próprio código para o histórico ficar individual.
    if (!registro["operador_codigo"]) {
      try {
        const authHeader = getRequest()?.headers.get("authorization") ?? "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        if (token) {
          const { data: u } = await supabase.auth.getUser(token);
          if (u.user?.id) {
            const papeis = await papeisDoUsuario(supabase as never, u.user.id);
            if (papeis.includes("operador") || papeis.includes("admin")) {
              const cod = await codigoEscopoOperador(papeis, { email: u.user.email }, u.user.id);
              if (cod && !cod.startsWith("__")) {
                registro["operador_codigo"] = cod;
              }
            }
          }
        }
      } catch {
        /* pedido público sem sessão */
      }
    }
    // Pedidos vindos de um link de operador do RJ usam as matrizes da região.
    if (data.regiao === "RJ" && !data.modelo_id) {
      const { data: modelos } = await supabase
        .from("modelos_atestado")
        .select("id,hospital_nome")
        .eq("regiao", "RJ")
        .order("ordem", { ascending: true });
      const lista = (modelos ?? []) as { id: string; hospital_nome: string }[];
      const alvo = (data.hospital ?? "").toLowerCase().trim();
      // Só vincula matriz se houver instituição; sem hospital não força a 1ª (ex.: SUS).
      const achado = alvo
        ? lista.find((m) =>
            (m.hospital_nome ?? "").toLowerCase().includes(alvo.split(" ")[0] ?? "@@"),
          )
        : null;
      if (achado) registro["modelo_id"] = achado.id;
    }
    // Médico padrão = mesmo do encaminhamento (Verônica), se o pedido ainda não trouxe outro.
    if (!registro["medico_nome"]) {
      const { MEDICO_PADRAO } = await import("./encaminhamento-tipos");
      registro["medico_nome"] = MEDICO_PADRAO.medico_nome;
      registro["medico_crm"] = MEDICO_PADRAO.medico_crm;
      registro["medico_uf"] = MEDICO_PADRAO.medico_uf;
    }
    // Matriz própria quando veio texto/rodapé do painel (igual personalizado).
    const querModelo =
      !registro["modelo_id"] &&
      (registro["texto_corpo"] ||
        typeof textoLocalIn === "string" ||
        typeof notaRodapeIn === "string");
    if (querModelo) {
      const { MODELO_PADRAO } = await import("./modelos");
      const { data: novoModelo, error: eModelo } = await supabase
        .from("modelos_atestado")
        .insert({
          nome: `Painel · ${String(registro["paciente_nome"] ?? "").slice(0, 60)}`,
          padrao: false,
          visivel: false,
          ordem: 999,
          titulo: String(registro["problema"] ?? "ATESTADO MÉDICO").slice(0, 80) || "ATESTADO MÉDICO",
          texto_corpo: String(registro["texto_corpo"] ?? MODELO_PADRAO.texto_corpo).slice(0, 4000),
          texto_local:
            typeof textoLocalIn === "string"
              ? textoLocalIn
              : MODELO_PADRAO.texto_local,
          nota_rodape:
            typeof notaRodapeIn === "string" ? notaRodapeIn : MODELO_PADRAO.nota_rodape,
          hospital_nome: String(registro["hospital"] ?? "").slice(0, 120),
          medico_nome: String(registro["medico_nome"] ?? "").slice(0, 120),
          medico_crm: String(registro["medico_crm"] ?? "").slice(0, 30),
          medico_uf: String(registro["medico_uf"] ?? "").slice(0, 2),
        } as never)
        .select("id")
        .single();
      if (eModelo) throw new Error("Não foi possível salvar o modelo do documento.");
      registro["modelo_id"] = novoModelo.id;
    }
    let codigo = gerarCodigoAtestado();
    for (let i = 0; i < 5; i++) {
      const { data: existe } = await supabase
        .from("atestados")
        .select("id")
        .eq("codigo", codigo)
        .maybeSingle();
      if (!existe) break;
      codigo = gerarCodigoAtestado();
    }
    registro["codigo"] = codigo;
    const { data: linha, error } = await supabase
      .from("atestados")
      .insert(registro as never)
      .select("codigo")
      .single();
    if (error)
      throw new Error(`Não foi possível registrar a solicitação. ${error.message ?? ""}`.trim());
    codigo = (linha as { codigo: string }).codigo;
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.solicitado",
      descricao: `Nova solicitação de ${data.paciente_nome} (${codigo})${
        data.operador_codigo ? ` — operador ${data.operador_codigo}` : ""
      }`,
      entidade: "atestados",
      entidade_id: codigo,
      meta: { dias: data.dias, valor: data.valor, operador: data.operador_codigo },
    });
    return { codigo };
  });


// Atualiza uma solicitação ainda pendente usando o código gerado (fluxo público).
export const atualizarSolicitacao = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { codigo: string; extras?: string[]; valor?: number; cid?: string; dias?: number }) => ({
      codigo: String(input.codigo ?? "").trim().slice(0, 40).toUpperCase(),
      extras: (input.extras ?? []).slice(0, 10).map((s) => String(s).slice(0, 40)),
      valor: Math.min(9999, Math.max(0, Number(input.valor) || 0)),
      cid: typeof input.cid === "string" ? input.cid.trim().slice(0, 12) : "",
      dias: Math.min(30, Math.max(1, Number(input.dias) || 1)),
    }),
  )
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Código inválido.");
    const supabase = await clienteAdmin();
    // Recalcula o preço no servidor e só permite alterar antes de gerar/confirmar Pix.
    const valorOficial = await calcularValorServidor(supabase, data.dias, data.extras);
    const { error } = await supabase
      .from("atestados")
      .update({
        extras: data.extras,
        valor: valorOficial,
        cid: data.cid || null,
        dias: data.dias,
      } as never)
      .eq("codigo", data.codigo)
      .eq("status", "pendente")
      .is("pagamento_id", null)
      .in("pagamento_status", ["nao_iniciado", "aguardando"]);
    if (error) throw new Error("Não foi possível atualizar a solicitação.");
    return { ok: true, valor: valorOficial };
  });

// Marca o pedido como aguardando pagamento assim que o cliente clica em "Pagar agora",
// garantindo que ele apareça imediatamente na aba Pendentes para atendimento.
export const marcarAguardandoPagamento = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "").trim().slice(0, 40).toUpperCase(),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Código inválido.");
    const supabase = await clienteAdmin();
    await supabase
      .from("atestados")
      .update({ pagamento_status: "aguardando", conferido: false } as never)
      .eq("codigo", data.codigo)
      .eq("status", "pendente")
      .in("pagamento_status", ["nao_iniciado", "aguardando"]);
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "pedido.aguardando_pagamento",
      descricao: `Cliente clicou em pagar no pedido ${data.codigo}`,
      entidade: "atestados",
      entidade_id: data.codigo,
    });
    return { ok: true };
  });



export const consultarAtestado = createServerFn({ method: "GET" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data }) => {
    // Código de prévia do painel — nunca é documento real.
    if (/PREVIA/i.test(data.codigo) || data.codigo === "CFMP-AT-PREVIA00") {
      return null;
    }
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("atestados")
      .select(
        "codigo,status,paciente_nome,cpf,nascimento,endereco,cep,dias,inicio_sintomas,data_emissao,emitido_em,medico_nome,medico_crm,medico_uf,cid,hospital,cidade,estado,problema,texto_corpo,modelo_id,extras",
      )
      .ilike("codigo", data.codigo)
      .maybeSingle();
    if (!linha) return null;
    const registro = linha as Record<string, unknown>;
    const valido = registro["status"] === "validado";
    let modelo: ModeloLinha | null = null;
    const modeloId = (registro["modelo_id"] as string) ?? null;
    if (modeloId) {
      const { data: m } = await supabase
        .from("modelos_atestado")
        .select("*")
        .eq("id", modeloId)
        .maybeSingle();
      modelo = (m as ModeloLinha | null) ?? null;
    }
    return {
      modelo,
      codigo: registro["codigo"] as string,
      valido,
      status: registro["status"] as string,
      paciente_nome: registro["paciente_nome"] as string,
      cpf: valido ? ((registro["cpf"] as string) ?? null) : null,
      nascimento: valido ? ((registro["nascimento"] as string) ?? null) : null,
      endereco: valido ? ((registro["endereco"] as string) ?? null) : null,
      cep: valido ? ((registro["cep"] as string) ?? null) : null,
      dias: registro["dias"] as number,
      inicio_sintomas: (registro["inicio_sintomas"] as string) ?? null,
      data_emissao: (registro["data_emissao"] as string) ?? null,
      emitido_em: valido ? ((registro["emitido_em"] as string) ?? null) : null,
      medico_nome: (registro["medico_nome"] as string) ?? null,
      medico_crm: (registro["medico_crm"] as string) ?? null,
      medico_uf: (registro["medico_uf"] as string) ?? null,
      hospital: (registro["hospital"] as string) ?? null,
      cidade: (registro["cidade"] as string) ?? null,
      estado: (registro["estado"] as string) ?? null,
      problema: (registro["problema"] as string) ?? null,
      texto_corpo: valido ? ((registro["texto_corpo"] as string) ?? null) : null,
      cid: valido ? ((registro["cid"] as string) ?? null) : null,
      extras: Array.isArray(registro["extras"])
        ? (registro["extras"] as string[])
        : [],
    };
  });

/** Títulos personalizados que NÃO são o atestado “clássico” do site. */
const TIPOS_DOC_OUTROS = [
  "ATESTADO ESCOLAR",
  "DECLARAÇÃO DE COMPARECIMENTO",
  "DECLARAÇÃO DE ACOMPANHAMENTO",
  "DECLARAÇÃO MÉDICA",
  "ATESTADO DE ACOMPANHAMENTO",
  "RECEITA MÉDICA",
  "PEDIDO DE EXAME",
  "LAUDO MÉDICO",
  "RELATÓRIO MÉDICO",
] as const;

const TIPOS_DOC_FILTRO = ["ATESTADO MÉDICO", "ATESTADO DE PISCINA", ...TIPOS_DOC_OUTROS] as const;

export const listarAtestados = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      busca?: string;
      status?: string;
      pagina?: number;
      conferido?: boolean;
      /**
       * Título (ex. PEDIDO DE EXAME), `__atestado__` = site + ATESTADO MÉDICO,
       * ou `__site__` = só solicitações do formulário (sem título personalizado).
       */
      tipoDocumento?: string | null;
    }) => ({
      busca: String(input.busca ?? "").slice(0, 80),
      status: String(input.status ?? "").slice(0, 20),
      pagina: Math.max(1, Number(input.pagina) || 1),
      conferido: typeof input.conferido === "boolean" ? input.conferido : null,
      tipoDocumento: String(input.tipoDocumento ?? "").trim().slice(0, 80) || null,
    }),
  )
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopos = await codigosEscopoOperador(papeis, context.claims, context.userId);
    const supabase = await clienteAdmin();
    // Documentos antigos / da Ana sem código do Sonho: unifica na abertura da lista.
    const meuCodigo = escopos.find((c) => !c.startsWith("__"));
    if (meuCodigo && escopos.length > 1) {
      // Pool compartilhado — já unificado em codigosEscopoOperador; reforça órfãos.
      await supabase
        .from("atestados")
        .update({ operador_codigo: meuCodigo } as never)
        .is("operador_codigo", null);
    } else if (meuCodigo) {
      await supabase
        .from("atestados")
        .update({ operador_codigo: meuCodigo } as never)
        .is("operador_codigo", null)
        .eq("validado_por", context.userId);
    }
    const porPagina = 20;
    const de = (data.pagina - 1) * porPagina;
    let query = supabase
      .from("atestados")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(de, de + porPagina - 1);
    // Pool compartilhado (Ana Clara ↔ sonhodecriança): todos os códigos do WhatsApp.
    // Usa `.in()` (não `.or()`): um segundo `.or()` da busca sobrescreveria o escopo.
    const codigosFiltro = codigosEscopoParaFiltro(escopos);
    if (codigosFiltro.length === 1) {
      query = query.ilike("operador_codigo", codigosFiltro[0]!);
    } else if (codigosFiltro.length > 1) {
      query = query.in("operador_codigo", codigosFiltro);
    } else {
      query = query.eq("operador_codigo", "__sem_operador__");
    }
    if (data.status) query = query.eq("status", data.status as never);
    if (data.conferido !== null) query = query.eq("conferido", data.conferido as never);
    if (data.busca) {
      const termo = `%${data.busca}%`;
      query = query.or(
        `paciente_nome.ilike.${termo},codigo.ilike.${termo},telefone.ilike.${termo},cpf.ilike.${termo}`,
      );
    }
    if (data.tipoDocumento === "__atestado__") {
      // Pedidos do site (Outros, CID…) + personalizado "ATESTADO MÉDICO" / "ATESTADO DE PISCINA".
      // Exclui declaração, receita, exame, laudo, relatório, acompanhamento (mantendo problema IS NULL).
      const filtros = TIPOS_DOC_OUTROS.map((t) => `problema.not.ilike."${t}%"`).join(",");
      query = query.or(`problema.is.null,and(${filtros})`);
    } else if (data.tipoDocumento === "__site__") {
      const filtros = TIPOS_DOC_FILTRO.map((t) => `problema.not.ilike."${t}%"`).join(",");
      query = query.or(`problema.is.null,and(${filtros})`);
    } else if (data.tipoDocumento === "DECLARAÇÃO DE COMPARECIMENTO") {
      // Inclui Declaração de Comparecimento, Declaração Médica e Declaração de Acompanhamento.
      query = query.ilike("problema", "DECLARAÇÃO%");
    } else if (data.tipoDocumento === "ATESTADO DE ACOMPANHAMENTO") {
      // Inclui tanto Atestado de Acompanhamento quanto Declaração de Acompanhamento.
      query = query.ilike("problema", "%ACOMPANHAMENTO%");
    } else if (data.tipoDocumento) {
      query = query.ilike("problema", `${data.tipoDocumento}%`);
    }
    const { data: linhas, count, error } = await query;
    if (error) throw new Error("Falha ao carregar atestados.");
    return { itens: linhas ?? [], total: count ?? 0, porPagina, pagina: data.pagina };
  });

export const salvarAtestado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; campos: Record<string, unknown> }) => input)
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopo = await codigosEscopoOperador(papeis, context.claims, context.userId);
    await garantirAtestadoDoEscopo(data.id, escopo);
    const permitidos = [
      "paciente_nome",
      "cpf",
      "nascimento",
      "endereco",
      "cep",
      "emitido_em",
      "email",
      "telefone",
      "cidade",
      "estado",
      "problema",
      "dias",
      "hospital",
      "cid",
      "medico_nome",
      "medico_crm",
      "medico_uf",
      "data_emissao",
      "inicio_sintomas",
      "observacoes_admin",
      "texto_corpo",
      "valor",
      "status",
      "extras",
    ];
    const campos: Record<string, unknown> = {};
    for (const chave of permitidos) {
      if (chave in data.campos) campos[chave] = data.campos[chave] === "" ? null : data.campos[chave];
    }
    if ("extras" in campos) {
      const brutos = Array.isArray(campos["extras"]) ? (campos["extras"] as unknown[]) : [];
      campos["extras"] = brutos
        .map((e) => {
          const s = String(e ?? "").trim();
          // Nome do acompanhado precisa de mais que 40 chars.
          if (/^acompanhado:/i.test(s)) return s.slice(0, 140);
          return s.slice(0, 40);
        })
        .filter(Boolean)
        .slice(0, 12);
    }
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("atestados").update(campos as never).eq("id", data.id);
    if (error) throw new Error("Não foi possível salvar as alterações.");

    // Rodapé / assinatura / instituição no modelo ligado.
    const editaRodape = "texto_local" in data.campos || "nota_rodape" in data.campos;
    const editaAssinaturaModelo =
      "assinatura_url" in data.campos || "mostrar_assinatura" in data.campos;
    const editaHospital = "hospital" in campos;
    if (editaRodape || editaAssinaturaModelo || editaHospital) {
      const textoLocal =
        "texto_local" in data.campos ? String(data.campos["texto_local"] ?? "").slice(0, 500) : null;
      const notaRodape =
        "nota_rodape" in data.campos ? String(data.campos["nota_rodape"] ?? "").slice(0, 2000) : null;
      const { data: atual } = await supabase
        .from("atestados")
        .select("modelo_id,paciente_nome,problema,hospital,medico_nome,medico_crm,medico_uf,texto_corpo")
        .eq("id", data.id)
        .maybeSingle();
      let modeloId = (atual?.modelo_id as string | null) ?? null;
      if (modeloId) {
        const patch: Record<string, string | boolean> = {};
        if (textoLocal !== null) patch["texto_local"] = textoLocal;
        if (notaRodape !== null) patch["nota_rodape"] = notaRodape;
        if ("assinatura_url" in data.campos) {
          patch["assinatura_url"] = String(data.campos["assinatura_url"] ?? "").slice(0, 500);
        }
        if ("mostrar_assinatura" in data.campos) {
          patch["mostrar_assinatura"] = Boolean(data.campos["mostrar_assinatura"]);
        }
        // Troca Amil→UPA (etc.): atualiza nome/logo no modelo ligado.
        // Hospital vazio = nenhuma instituição → limpa logo antiga (ex.: SUS).
        if (editaHospital) {
          const { matrizHospital } = await import("./hospitais");
          const hospitalNovo = String(campos["hospital"] ?? "").trim();
          if (!hospitalNovo) {
            patch["hospital_nome"] = "";
            patch["logo_url"] = "";
          } else {
            const matriz = matrizHospital(hospitalNovo);
            patch["hospital_nome"] = (matriz?.rotulo || hospitalNovo).slice(0, 120);
            patch["logo_url"] = matriz?.logo ? String(matriz.logo).slice(0, 500) : "";
          }
        }
        // Mantém médico do formulário no modelo (carimbo dinâmico).
        if ("medico_nome" in campos) patch["medico_nome"] = String(campos["medico_nome"] ?? "").slice(0, 120);
        if ("medico_crm" in campos) patch["medico_crm"] = String(campos["medico_crm"] ?? "").slice(0, 30);
        if ("medico_uf" in campos) patch["medico_uf"] = String(campos["medico_uf"] ?? "").slice(0, 2);
        if (Object.keys(patch).length) {
          const { error: eMod } = await supabase
            .from("modelos_atestado")
            .update(patch as never)
            .eq("id", modeloId);
          if (eMod) throw new Error("Não foi possível atualizar o rodapé/assinatura do documento.");
        }
      } else if (editaRodape) {
        // Documento sem matriz própria: cria uma só pra este atestado.
        const { data: novoModelo, error: eNovo } = await supabase
          .from("modelos_atestado")
          .insert({
            nome: `Edição · ${String(atual?.paciente_nome ?? "").slice(0, 60) || data.id.slice(0, 8)}`,
            padrao: false,
            visivel: false,
            ordem: 999,
            titulo: String(atual?.problema ?? "ATESTADO MÉDICO").slice(0, 80) || "ATESTADO MÉDICO",
            texto_corpo: String(atual?.texto_corpo ?? "").slice(0, 4000),
            texto_local: textoLocal ?? "{cidade}{estado}, {data_extenso}.",
            nota_rodape: notaRodape ?? "",
            hospital_nome: String(atual?.hospital ?? "").slice(0, 120),
            medico_nome: String(atual?.medico_nome ?? "").slice(0, 120),
            medico_crm: String(atual?.medico_crm ?? "").slice(0, 30),
            medico_uf: String(atual?.medico_uf ?? "").slice(0, 2),
          } as never)
          .select("id")
          .single();
        if (eNovo || !novoModelo) throw new Error("Não foi possível criar o rodapé do documento.");
        modeloId = novoModelo.id as string;
        const { error: eLink } = await supabase
          .from("atestados")
          .update({ modelo_id: modeloId } as never)
          .eq("id", data.id);
        if (eLink) throw new Error("Não foi possível vincular o rodapé ao documento.");
      }
    }

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.editado",
      descricao: `Atestado editado (${[...Object.keys(campos), ...(editaRodape ? ["rodape"] : [])].join(", ")})`,
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      entidade_id: data.id,
    });
    // Devolve a linha fresca pra prévia/lista atualizarem sem esperar outro "Atualizar".
    const { data: fresco } = await supabase.from("atestados").select("*").eq("id", data.id).maybeSingle();
    return { ok: true as const, atestado: fresco ?? null };
  });

function limparComprovantePdf(v: unknown) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const ok =
    s.startsWith("data:application/pdf") ||
    s.startsWith("data:image/jpeg") ||
    s.startsWith("data:image/jpg") ||
    s.startsWith("data:image/png") ||
    s.startsWith("data:image/webp");
  if (!ok) {
    throw new Error("O comprovante precisa ser PDF ou foto (JPG/PNG).");
  }
  if (s.length > 2_500_000) {
    throw new Error("Comprovante muito grande (máx. ~1,8 MB).");
  }
  return s;
}

export const definirStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: string; comprovantePdf?: string | null }) => ({
    id: String(input.id ?? ""),
    status: String(input.status ?? ""),
    comprovantePdf: input.comprovantePdf ? limparComprovantePdf(input.comprovantePdf) : "",
  }))
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopo = await codigosEscopoOperador(papeis, context.claims, context.userId);
    await garantirAtestadoDoEscopo(data.id, escopo);
    const validos = ["pendente", "validado", "recusado", "cancelado"];
    if (!validos.includes(data.status)) throw new Error("Status inválido.");
    const supabase = await clienteAdmin();
    const { data: atual } = await supabase
      .from("atestados")
      .select("codigo,data_emissao,emitido_em,observacoes_admin")
      .eq("id", data.id)
      .maybeSingle();
    const row = atual as {
      codigo?: string;
      data_emissao?: string | null;
      emitido_em?: string | null;
      observacoes_admin?: string | null;
    } | null;
    const codigoAtual = String(row?.codigo ?? "");

    const campos: Record<string, unknown> = { status: data.status };
    if (data.status === "validado") {
      campos["validado_em"] = new Date().toISOString();
      campos["validado_por"] = context.userId;
      // Painel principal sempre envia o PDF; fluxos RJ/modelos podem validar sem anexo.
      if (data.comprovantePdf) campos["comprovante_pagamento"] = data.comprovantePdf;
      // Não sobrescrever a emissão que o médico escolheu (ex.: dia 20).
      // Só preenche data_emissao se ainda estiver vazia.
      const dataJaTem = String(row?.data_emissao ?? "").trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataJaTem)) {
        const { diaBrasilIso, parseDataHoraBrasil } = await import("./data-brasil");
        const emitido = parseDataHoraBrasil(row?.emitido_em);
        campos["data_emissao"] = emitido ? diaBrasilIso(emitido) : diaBrasilIso(new Date());
      }
      // Na validação, código curto vira CFMP-AT-XXXXXXXX (estilo CFMP-RM-…).
      if (!ehCodigoCfmpAtestado(codigoAtual)) {
        campos["codigo"] = promoverCodigoAtestado(codigoAtual);
      }
    } else {
      campos["validado_em"] = null;
      campos["validado_por"] = null;
    }

    async function gravar(camposUpdate: Record<string, unknown>) {
      return supabase.from("atestados").update(camposUpdate as never).eq("id", data.id);
    }

    let { error } = await gravar(campos);
    // Sem coluna comprovante_pagamento: guarda o PDF em observacoes_admin (fallback).
    if (
      error &&
      data.status === "validado" &&
      data.comprovantePdf &&
      /comprovante_pagamento|column|does not exist/i.test(error.message)
    ) {
      const { observacoesComComprovante } = await import("./comprovante-pagamento");
      const { comprovante_pagamento: _ignorado, ...semColuna } = campos;
      semColuna["observacoes_admin"] = observacoesComComprovante(
        row?.observacoes_admin,
        data.comprovantePdf,
      );
      ({ error } = await gravar(semColuna));
    }
    if (error) {
      if (data.status === "validado" && campos["codigo"]) {
        // Colisão de código promovido → gera outro e tenta de novo.
        campos["codigo"] = gerarCodigoAtestado();
        const { error: e2 } = await gravar(campos);
        if (e2) throw new Error("Não foi possível atualizar o status.");
      } else {
        throw new Error("Não foi possível atualizar o status.");
      }
    }
    const codigoFinal =
      typeof campos["codigo"] === "string" ? campos["codigo"] : codigoAtual || null;
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: `atestado.${data.status}`,
      descricao: `Status alterado para ${data.status}${
        codigoFinal ? ` (${codigoFinal})` : ""
      }${data.status === "validado" && data.comprovantePdf ? " · com comprovante" : ""}`,
      nivel: data.status === "recusado" ? "alerta" : "info",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      entidade_id: data.id,
    });
    return { ok: true, codigo: codigoFinal };
  });

/** Atestados validados com comprovante PDF anexado (aba Pagaram). */
export const listarPagaramComprovante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { busca?: string; pagina?: number }) => ({
    busca: String(input?.busca ?? "").slice(0, 80),
    pagina: Math.max(1, Number(input?.pagina) || 1),
  }))
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopos = await codigosEscopoOperador(papeis, context.claims, context.userId);
    const supabase = await clienteAdmin();
    const porPagina = 20;
    const de = (data.pagina - 1) * porPagina;
    const { temComprovantePdf, normalizarItemComComprovante } = await import(
      "./comprovante-pagamento"
    );

    const codigosFiltro = codigosEscopoParaFiltro(escopos);
    const aplicarEscopo = <T extends { ilike: Function; in: Function; eq: Function }>(q: T) => {
      if (codigosFiltro.length === 1) return q.ilike("operador_codigo", codigosFiltro[0]!) as T;
      if (codigosFiltro.length > 1) return q.in("operador_codigo", codigosFiltro) as T;
      return q.eq("operador_codigo", "__sem_operador__") as T;
    };

    // 1) Coluna dedicada (migration 0033).
    let query = supabase
      .from("atestados")
      .select(
        "id,codigo,paciente_nome,cpf,telefone,problema,hospital,valor,validado_em,created_at,operador_codigo,regiao,comprovante_pagamento,observacoes_admin,status",
        { count: "exact" },
      )
      .eq("status", "validado")
      .not("comprovante_pagamento", "is", null)
      .order("validado_em", { ascending: false })
      .range(de, de + porPagina - 1);
    query = aplicarEscopo(query);
    if (data.busca) {
      const termo = `%${data.busca}%`;
      query = query.or(
        `paciente_nome.ilike.${termo},codigo.ilike.${termo},telefone.ilike.${termo},cpf.ilike.${termo}`,
      );
    }
    let { data: linhas, count, error } = await query;

    // 2) Fallback: comprovante embutido em observacoes_admin (sem migration).
    if (error && /comprovante_pagamento|column|does not exist/i.test(error.message)) {
      let q2 = supabase
        .from("atestados")
        .select(
          "id,codigo,paciente_nome,cpf,telefone,problema,hospital,valor,validado_em,created_at,operador_codigo,regiao,observacoes_admin,status",
          { count: "exact" },
        )
        .eq("status", "validado")
        .ilike("observacoes_admin", "%[[COMPROVANTE_PAGAMENTO]]%")
        .order("validado_em", { ascending: false })
        .range(de, de + porPagina - 1);
      q2 = aplicarEscopo(q2);
      if (data.busca) {
        const termo = `%${data.busca}%`;
        q2 = q2.or(
          `paciente_nome.ilike.${termo},codigo.ilike.${termo},telefone.ilike.${termo},cpf.ilike.${termo}`,
        );
      }
      ({ data: linhas, count, error } = await q2);
    }

    if (error) throw new Error("Falha ao carregar comprovantes.");

    const itens = (linhas ?? [])
      .map((l) =>
        normalizarItemComComprovante(
          l as {
            comprovante_pagamento?: string | null;
            observacoes_admin?: string | null;
          },
        ),
      )
      .filter((l) => temComprovantePdf(l));

    return { itens, total: count ?? itens.length, porPagina, pagina: data.pagina };
  });

export const marcarConferido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; conferido?: boolean }) => ({
    id: String(input.id ?? ""),
    conferido: input.conferido === false ? false : true,
  }))
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopo = await codigosEscopoOperador(papeis, context.claims, context.userId);
    await garantirAtestadoDoEscopo(data.id, escopo);
    const supabase = await clienteAdmin();
    const campos = {
      conferido: data.conferido,
      conferido_em: data.conferido ? new Date().toISOString() : null,
      conferido_por: data.conferido ? context.userId : null,
    };
    const { error } = await supabase.from("atestados").update(campos as never).eq("id", data.id);
    if (error) throw new Error("Não foi possível marcar como conferido.");
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: data.conferido ? "atestado.conferido" : "atestado.conferencia_desfeita",
      descricao: data.conferido ? "Atestado marcado como conferido" : "Conferência desfeita",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      entidade_id: data.id,
    });
    return { ok: true };
  });

export const excluirAtestado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopo = await codigosEscopoOperador(papeis, context.claims, context.userId);
    await garantirAtestadoDoEscopo(data.id, escopo);
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("atestados").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir.");
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.excluido",
      descricao: "Atestado excluído definitivamente",
      nivel: "alerta",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      entidade_id: data.id,
    });
    return { ok: true };
  });

/** Apaga vários documentos (só os do próprio escopo de operador). */
export const excluirAtestadosLote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ids: string[] }) => ({
    ids: [...new Set((input?.ids ?? []).map((id) => String(id ?? "").trim()).filter(Boolean))].slice(
      0,
      100,
    ),
  }))
  .handler(async ({ data, context }) => {
    if (!data.ids.length) throw new Error("Nenhum documento selecionado.");
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopo = await codigosEscopoOperador(papeis, context.claims, context.userId);
    const supabase = await clienteAdmin();
    let apagados = 0;
    for (const id of data.ids) {
      await garantirAtestadoDoEscopo(id, escopo);
      const { error } = await supabase.from("atestados").delete().eq("id", id);
      if (error) throw new Error("Não foi possível excluir um dos documentos.");
      apagados += 1;
    }
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.excluido_lote",
      descricao: `${apagados} documento(s) excluído(s) em lote`,
      nivel: "alerta",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      meta: { quantidade: apagados },
    });
    return { ok: true, apagados };
  });

/** Início/fim do dia civil em América/São Paulo (00:00 → 23:59:59.999). */
function intervaloDiaBrasil(agora = new Date()) {
  const dia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  const inicio = new Date(`${dia}T00:00:00.000-03:00`);
  const fim = new Date(`${dia}T23:59:59.999-03:00`);
  return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString(), dia };
}

function noDia(iso: string | null | undefined, inicioIso: string, fimIso: string) {
  if (!iso) return false;
  return iso >= inicioIso && iso <= fimIso;
}

/** Tabela de preços por dias (1 → 39,90 …); fallback se o pedido não tiver valor gravado. */
const PRECO_DIA_FALLBACK: Record<number, number> = {
  1: 39.9,
  2: 42.9,
  3: 49.9,
  5: 59.9,
  7: 69.9,
  10: 79.9,
  14: 99.9,
  15: 89.9,
};

export const resumoAtestados = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopos = await codigosEscopoOperador(papeis, context.claims, context.userId);
    const supabase = await clienteAdmin();
    const { inicioIso, fimIso, dia } = intervaloDiaBrasil();
    let qResumo = supabase
      .from("atestados")
      .select("status,valor,dias,conferido,created_at,validado_em,pagamento_status")
      .or(`created_at.gte.${inicioIso},validado_em.gte.${inicioIso}`);
    const codigosFiltro = codigosEscopoParaFiltro(escopos);
    if (codigosFiltro.length === 1) {
      qResumo = qResumo.ilike("operador_codigo", codigosFiltro[0]!);
    } else if (codigosFiltro.length > 1) {
      qResumo = qResumo.in("operador_codigo", codigosFiltro);
    } else {
      qResumo = qResumo.eq("operador_codigo", "__sem_operador__");
    }
    const [{ data }, { data: precos }] = await Promise.all([
      qResumo,
      supabase.from("precos_dias").select("dias,preco"),
    ]);

    const mapaPreco = new Map<number, number>();
    for (const [d, p] of Object.entries(PRECO_DIA_FALLBACK)) mapaPreco.set(Number(d), p);
    for (const p of (precos ?? []) as { dias: number; preco: number }[]) {
      mapaPreco.set(Number(p.dias), Number(p.preco));
    }

    function valorDoPedido(l: { valor: number | null; dias: number | null }) {
      const gravado = Number(l.valor ?? 0);
      if (gravado > 0) return gravado;
      const dias = Math.min(30, Math.max(1, Number(l.dias) || 1));
      return mapaPreco.get(dias) ?? PRECO_DIA_FALLBACK[1] ?? 39.9;
    }

    const linhas = (data ?? []) as {
      status: string;
      valor: number | null;
      dias: number | null;
      conferido: boolean;
      created_at: string;
      validado_em: string | null;
      pagamento_status: string;
    }[];

    const criadosHoje = linhas.filter((l) => noDia(l.created_at, inicioIso, fimIso));
    // Validado no dia = marcados como validado hoje (pago / liberado no QR).
    const validadosHoje = linhas.filter(
      (l) =>
        l.status === "validado" &&
        noDia(l.validado_em ?? l.created_at, inicioIso, fimIso),
    );

    return {
      total: criadosHoje.length,
      pendentes: criadosHoje.filter((l) => l.status === "pendente" && !l.conferido).length,
      validados: validadosHoje.length,
      faturamento: validadosHoje.reduce((acc, l) => acc + valorDoPedido(l), 0),
      dia,
    };
  });
