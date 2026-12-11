import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  clienteAdmin,
  codigoEscopoOperador,
  codigosEscopoOperador,
  codigosEscopoParaFiltro,
  exigirEquipe,
} from "./atestados.server";
import {
  CODIGO_ENCAMINHAMENTO_DEMO,
  encaminhamentoDemo,
  gerarCodigoEncaminhamento,
  MEDICO_PADRAO,
  TEXTO_DECLARACAO_PADRAO,
  TIPO_DOCUMENTO_PADRAO,
  VALOR_ENCAMINHAMENTO_PADRAO,
  normalizarTipoDocumento,
  type Encaminhamento,
} from "./encaminhamento-tipos";

function limpar(v: unknown, max = 500) {
  return String(v ?? "")
    .trim()
    .slice(0, max);
}

function hojeIso() {
  return new Date().toISOString().slice(0, 10);
}

function comTipoNormalizado(row: Encaminhamento | null | undefined): Encaminhamento | null {
  if (!row) return null;
  return { ...row, tipo_documento: normalizarTipoDocumento(row.tipo_documento) };
}

/** Cria pedido de encaminhamento (chat ou painel). */
export const criarEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      pacienteNome?: string;
      pacienteSexo?: string;
      pacienteCpf?: string;
      textoDeclaracao?: string;
      conversaId?: string | null;
    }) => ({
      pacienteNome: limpar(input?.pacienteNome, 120),
      pacienteSexo: limpar(input?.pacienteSexo, 20),
      pacienteCpf: limpar(input?.pacienteCpf, 14).replace(/\D/g, ""),
      // Vazio = médico preenche depois (chat só coleta dados do paciente).
      textoDeclaracao: limpar(input?.textoDeclaracao, 4000),
      conversaId: input?.conversaId ? limpar(input.conversaId, 40) : null,
    }),
  )
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    // Sempre grava o userId (equipe também) — a FK foi removida na 0014.
    // Assim o chat consegue ligar o pedido e o card da prévia/Pix aparece.
    const clienteId = context.userId;

    let codigo = gerarCodigoEncaminhamento();
    for (let i = 0; i < 5; i++) {
      const { data: existe } = await supabase
        .from("encaminhamentos")
        .select("id")
        .eq("codigo", codigo)
        .maybeSingle();
      if (!existe) break;
      codigo = gerarCodigoEncaminhamento();
    }

    // Liga à conversa do canal encaminhamento se o chat não passou o id.
    let conversaId = data.conversaId;
    if (!conversaId) {
      const { data: conv } = await supabase
        .from("conversas")
        .select("id")
        .eq("cliente_id", context.userId)
        .eq("canal", "encaminhamento")
        .order("ultima_mensagem_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      conversaId = (conv as { id: string } | null)?.id ?? null;
    }

    const base = {
      codigo,
      status: "pendente",
      tipo_documento: TIPO_DOCUMENTO_PADRAO,
      paciente_nome: data.pacienteNome,
      paciente_sexo: data.pacienteSexo,
      paciente_cpf: data.pacienteCpf,
      data_emissao: hojeIso(),
      texto_declaracao: data.textoDeclaracao,
      ...MEDICO_PADRAO,
      cliente_id: clienteId,
      conversa_id: conversaId,
    };

    // valor/pagamento_* = 0013; tipo_documento = 0015 — se coluna faltar, tenta sem.
    const comPagamento = {
      ...base,
      valor: VALOR_ENCAMINHAMENTO_PADRAO,
      pagamento_status: "nao_iniciado",
    };
    const semTipo = { ...comPagamento } as Record<string, unknown>;
    delete semTipo["tipo_documento"];

    let criado: Encaminhamento | null = null;
    let errorMsg = "";
    for (const linha of [comPagamento, semTipo, base]) {
      const { data: row, error } = await supabase
        .from("encaminhamentos")
        .insert(linha as never)
        .select("*")
        .maybeSingle();
      if (!error && row) {
        criado = row as Encaminhamento;
        break;
      }
      errorMsg = error?.message ?? "erro desconhecido";
      if (/cliente_id|foreign key/i.test(errorMsg) && linha.cliente_id) {
        (linha as { cliente_id: string | null }).cliente_id = null;
        const retry = await supabase
          .from("encaminhamentos")
          .insert(linha as never)
          .select("*")
          .maybeSingle();
        if (!retry.error && retry.data) {
          criado = retry.data as Encaminhamento;
          break;
        }
        errorMsg = retry.error?.message ?? errorMsg;
      }
      if (!/column|does not exist|pagamento|valor/i.test(errorMsg)) break;
    }
    if (!criado) throw new Error(errorMsg || "Não foi possível criar o encaminhamento.");

    if (conversaId) {
      await supabase
        .from("conversas")
        .update({ encaminhamento_id: criado.id, canal: "encaminhamento" } as never)
        .eq("id", conversaId);
    }

    return criado;
  });

/** Lista para a equipe. */
export const listarEncaminhamentos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const escopos = await codigosEscopoOperador(papeis, context.claims, context.userId);
    const supabase = await clienteAdmin();
    const codigosFiltro = codigosEscopoParaFiltro(escopos);
    let q = supabase
      .from("encaminhamentos")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (codigosFiltro.length === 1) q = q.ilike("operador_codigo", codigosFiltro[0]!);
    else if (codigosFiltro.length > 1) q = q.in("operador_codigo", codigosFiltro);
    else q = q.eq("operador_codigo", "__sem_operador__");
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return ((data ?? []) as Encaminhamento[]).map((e) => ({
      ...e,
      tipo_documento: normalizarTipoDocumento(e.tipo_documento),
    }));
  });

/** Documento ligado à conversa (aba Documento no chat de atendimento). */
export const encaminhamentoDaConversa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string }) => ({
    conversaId: limpar(input?.conversaId, 40),
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!data.conversaId) return null;
    const supabase = await clienteAdmin();
    const { data: conv } = await supabase
      .from("conversas")
      .select("encaminhamento_id,cliente_id")
      .eq("id", data.conversaId)
      .maybeSingle();
    const encId = (conv as { encaminhamento_id?: string | null } | null)?.encaminhamento_id;
    const clienteId = (conv as { cliente_id?: string | null } | null)?.cliente_id;
    if (encId) {
      const { data: enc } = await supabase.from("encaminhamentos").select("*").eq("id", encId).maybeSingle();
      if (enc) return comTipoNormalizado(enc as Encaminhamento);
    }
    // Fallback: último pedido do paciente nesta conversa / conta
    if (clienteId) {
      const { data: enc } = await supabase
        .from("encaminhamentos")
        .select("*")
        .eq("cliente_id", clienteId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (enc) {
        const e = enc as Encaminhamento;
        await supabase
          .from("conversas")
          .update({ encaminhamento_id: e.id } as never)
          .eq("id", data.conversaId);
        return comTipoNormalizado(e);
      }
    }
    const { data: porConversa } = await supabase
      .from("encaminhamentos")
      .select("*")
      .eq("conversa_id", data.conversaId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return comTipoNormalizado(porConversa as Encaminhamento | null);
  });

/** Salva campos editáveis (equipe) — sem 2FA: operador/médico valida livre. */
export const salvarEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      pacienteNome?: string;
      pacienteSexo?: string;
      pacienteCpf?: string;
      dataEmissao?: string | null;
      textoDeclaracao?: string;
      tipoDocumento?: string;
      medicoNome?: string;
      medicoCrm?: string;
      medicoUf?: string;
      especialidade?: string;
      consultorio?: string;
      hospital?: string;
      endereco?: string;
      telefone?: string;
      status?: string;
    }) => ({
      id: limpar(input?.id, 40),
      pacienteNome: input.pacienteNome !== undefined ? limpar(input.pacienteNome, 120) : undefined,
      pacienteSexo: input.pacienteSexo !== undefined ? limpar(input.pacienteSexo, 20) : undefined,
      pacienteCpf:
        input.pacienteCpf !== undefined ? limpar(input.pacienteCpf, 14).replace(/\D/g, "") : undefined,
      dataEmissao: input.dataEmissao !== undefined ? limpar(input.dataEmissao, 10) || null : undefined,
      textoDeclaracao:
        input.textoDeclaracao !== undefined ? limpar(input.textoDeclaracao, 4000) : undefined,
      tipoDocumento: input.tipoDocumento !== undefined ? limpar(input.tipoDocumento, 80) : undefined,
      medicoNome: input.medicoNome !== undefined ? limpar(input.medicoNome, 120) : undefined,
      medicoCrm: input.medicoCrm !== undefined ? limpar(input.medicoCrm, 40) : undefined,
      medicoUf: input.medicoUf !== undefined ? limpar(input.medicoUf, 2) : undefined,
      especialidade: input.especialidade !== undefined ? limpar(input.especialidade, 120) : undefined,
      consultorio: input.consultorio !== undefined ? limpar(input.consultorio, 120) : undefined,
      hospital: input.hospital !== undefined ? limpar(input.hospital, 120) : undefined,
      endereco: input.endereco !== undefined ? limpar(input.endereco, 240) : undefined,
      telefone: input.telefone !== undefined ? limpar(input.telefone, 40) : undefined,
      status: input.status !== undefined ? limpar(input.status, 20) : undefined,
    }),
  )
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!data.id) throw new Error("ID inválido.");
    const supabase = await clienteAdmin();
    const patch: Record<string, unknown> = {};
    if (data.pacienteNome !== undefined) patch.paciente_nome = data.pacienteNome;
    if (data.pacienteSexo !== undefined) patch.paciente_sexo = data.pacienteSexo;
    if (data.pacienteCpf !== undefined) patch.paciente_cpf = data.pacienteCpf;
    if (data.dataEmissao !== undefined) patch.data_emissao = data.dataEmissao;
    if (data.textoDeclaracao !== undefined) patch.texto_declaracao = data.textoDeclaracao;
    if (data.tipoDocumento !== undefined) patch.tipo_documento = normalizarTipoDocumento(data.tipoDocumento);
    if (data.medicoNome !== undefined) patch.medico_nome = data.medicoNome;
    if (data.medicoCrm !== undefined) patch.medico_crm = data.medicoCrm;
    if (data.medicoUf !== undefined) patch.medico_uf = data.medicoUf;
    if (data.especialidade !== undefined) patch.especialidade = data.especialidade;
    if (data.consultorio !== undefined) patch.consultorio = data.consultorio;
    if (data.hospital !== undefined) patch.hospital = data.hospital;
    if (data.endereco !== undefined) patch.endereco = data.endereco;
    if (data.telefone !== undefined) patch.telefone = data.telefone;
    if (data.status && ["pendente", "emitido", "cancelado"].includes(data.status)) {
      patch.status = data.status;
      if (data.status === "emitido") patch.emitido_em = new Date().toISOString();
    }
    let { error } = await supabase
      .from("encaminhamentos")
      .update(patch as never)
      .eq("id", data.id);
    // Coluna hospital = migration 0020; se ainda não rodou, salva o resto.
    if (error && data.hospital !== undefined && /hospital/i.test(error.message)) {
      const { hospital: _h, ...semHospital } = patch;
      ({ error } = await supabase
        .from("encaminhamentos")
        .update(semHospital as never)
        .eq("id", data.id));
    }
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Consulta pública por código CFMP (só emitidos). */
export const consultarEncaminhamento = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: limpar(input?.codigo, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Informe o código.");
    // Demo interno (já “emitido”). Pendente/cancelado nunca aparece na consulta pública.
    if (data.codigo === CODIGO_ENCAMINHAMENTO_DEMO) {
      return { encontrado: true as const, emitido: true as const, ...encaminhamentoDemo() };
    }
    const supabase = await clienteAdmin();
    // Só documentos emitidos: QR/código antes da emissão = “não consta”.
    const { data: linha, error } = await supabase
      .from("encaminhamentos")
      .select("*")
      .eq("codigo", data.codigo)
      .eq("status", "emitido")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) return null;
    const enc = comTipoNormalizado(linha as Encaminhamento)!;

    // Logo de fundo: hospital gravado no doc, senão o do atestado do mesmo CPF/cliente.
    let hospital = String((linha as { hospital?: string | null }).hospital ?? "").trim();
    if (!hospital) {
      const cpfDigitos = enc.paciente_cpf?.replace(/\D/g, "") ?? "";
      if (cpfDigitos.length >= 11) {
        const cpfFmt = cpfDigitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
        const { data: ats } = await supabase
          .from("atestados")
          .select("hospital, cpf")
          .or(`cpf.eq.${cpfDigitos},cpf.eq.${cpfFmt}`)
          .not("hospital", "is", null)
          .order("created_at", { ascending: false })
          .limit(5);
        const achado = (ats as { hospital?: string | null }[] | null)?.find((a) =>
          String(a.hospital ?? "").trim(),
        );
        hospital = String(achado?.hospital ?? "").trim();
      }
      if (!hospital && enc.cliente_id) {
        const { data: atCli } = await supabase
          .from("atestados")
          .select("hospital")
          .eq("cliente_id", enc.cliente_id)
          .not("hospital", "is", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        hospital = String((atCli as { hospital?: string | null } | null)?.hospital ?? "").trim();
      }
    }

    return {
      encontrado: true as const,
      emitido: true as const,
      ...enc,
      hospital: hospital || enc.hospital || null,
    };
  });

/**
 * Valida (libera QR/código na consulta) ou revoga — livre para operador/médico (sem autenticador).
 * status "emitido" = validado publicamente.
 */
export const definirStatusEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: string }) => ({
    id: limpar(input?.id, 40),
    status: limpar(input?.status, 20),
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!["pendente", "emitido", "cancelado"].includes(data.status)) {
      throw new Error("Status inválido.");
    }
    const supabase = await clienteAdmin();
    const campos: Record<string, unknown> = { status: data.status };
    if (data.status === "emitido") {
      campos.emitido_em = new Date().toISOString();
      if (!campos.data_emissao) campos.data_emissao = hojeIso();
    } else {
      campos.emitido_em = null;
    }
    const { error } = await supabase
      .from("encaminhamentos")
      .update(campos as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Atalho: validar documento (libera QR/código) — sem autenticador. */
export const emitirEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: limpar(input?.id, 40) }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { error } = await supabase
      .from("encaminhamentos")
      .update({ status: "emitido", emitido_em: new Date().toISOString(), data_emissao: hojeIso() } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Busca encaminhamento do cliente (chat / conta) — prévia sempre; original se pago ou validado. */
export const meuEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: limpar(input?.codigo, 40).toUpperCase().replace(/\s+/g, ""),
  }))
  .handler(async ({ data, context }) => {
    if (!data.codigo) return null;
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("encaminhamentos")
      .select("*")
      .eq("codigo", data.codigo)
      .maybeSingle();
    if (!linha) return null;
    const enc = linha as Encaminhamento;
    // Dono, pedido sem cliente (teste equipe) ou staff — prévia no chat.
    const dono = enc.cliente_id === context.userId || !enc.cliente_id;
    if (!dono) {
      const { data: papeis } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      if (!(papeis ?? []).length) return null;
    }
    // Reivindica pra conta se veio sem cliente_id (admin testou e depois paciente paga).
    if (!enc.cliente_id) {
      await supabase
        .from("encaminhamentos")
        .update({ cliente_id: context.userId } as never)
        .eq("id", enc.id)
        .is("cliente_id", null);
      enc.cliente_id = context.userId;
    }
    return {
      campos: enc,
      pago: enc.pagamento_status === "pago",
      validado: enc.status === "emitido",
    };
  });
