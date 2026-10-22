import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { exigir2fa } from "./exigir-2fa";
import { clienteAdmin, exigirEquipe } from "./atestados.server";
import {
  CODIGO_ENCAMINHAMENTO_DEMO,
  encaminhamentoDemo,
  gerarCodigoEncaminhamento,
  MEDICO_PADRAO,
  TEXTO_DECLARACAO_PADRAO,
  VALOR_ENCAMINHAMENTO_PADRAO,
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
      textoDeclaracao: limpar(input?.textoDeclaracao, 4000) || TEXTO_DECLARACAO_PADRAO,
      conversaId: input?.conversaId ? limpar(input.conversaId, 40) : null,
    }),
  )
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const clienteId = await resolverClienteId(supabase, context.userId);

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

    const base = {
      codigo,
      status: "pendente",
      paciente_nome: data.pacienteNome,
      paciente_sexo: data.pacienteSexo,
      paciente_cpf: data.pacienteCpf,
      data_emissao: hojeIso(),
      texto_declaracao: data.textoDeclaracao,
      ...MEDICO_PADRAO,
      cliente_id: clienteId,
      conversa_id: data.conversaId,
    };

    // valor/pagamento_* vêm da migration 0013; se ainda não rodou, tenta sem esses campos.
    const comPagamento = {
      ...base,
      valor: VALOR_ENCAMINHAMENTO_PADRAO,
      pagamento_status: "nao_iniciado",
    };

    let criado: Encaminhamento | null = null;
    let errorMsg = "";
    for (const linha of [comPagamento, base]) {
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
      // Coluna inexistente → tenta de novo sem pagamento; FK de cliente → zera e tenta.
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

    if (data.conversaId) {
      await supabase
        .from("conversas")
        .update({ encaminhamento_id: criado.id, canal: "encaminhamento" } as never)
        .eq("id", data.conversaId);
    }

    return criado;
  });

/** Liga à conta do paciente; equipe/teste fica sem cliente_id (evita FK quebrada). */
async function resolverClienteId(
  supabase: Awaited<ReturnType<typeof clienteAdmin>>,
  userId: string,
): Promise<string | null> {
  const { data: existente } = await supabase
    .from("clientes")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existente) return userId;

  const { data: papeis } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if ((papeis ?? []).length) return null;

  const { data: u } = await supabase.auth.admin.getUserById(userId);
  const meta = (u.user?.user_metadata ?? {}) as { full_name?: string; name?: string };
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codigo = "";
  for (let i = 0; i < 7; i++) codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  const { error } = await supabase.from("clientes").insert({
    user_id: userId,
    nome: meta.full_name ?? meta.name ?? null,
    email: u.user?.email ?? null,
    codigo_indicacao: codigo,
  } as never);
  if (error) return null;
  return userId;
}

/** Lista para a equipe. */
export const listarEncaminhamentos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data, error } = await supabase
      .from("encaminhamentos")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []) as Encaminhamento[];
  });

/** Salva campos editáveis (equipe). */
export const salvarEncaminhamento = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
  .inputValidator(
    (input: {
      id: string;
      pacienteNome?: string;
      pacienteSexo?: string;
      pacienteCpf?: string;
      dataEmissao?: string | null;
      textoDeclaracao?: string;
      medicoNome?: string;
      medicoCrm?: string;
      medicoUf?: string;
      especialidade?: string;
      consultorio?: string;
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
      medicoNome: input.medicoNome !== undefined ? limpar(input.medicoNome, 120) : undefined,
      medicoCrm: input.medicoCrm !== undefined ? limpar(input.medicoCrm, 40) : undefined,
      medicoUf: input.medicoUf !== undefined ? limpar(input.medicoUf, 2) : undefined,
      especialidade: input.especialidade !== undefined ? limpar(input.especialidade, 120) : undefined,
      consultorio: input.consultorio !== undefined ? limpar(input.consultorio, 120) : undefined,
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
    if (data.medicoNome !== undefined) patch.medico_nome = data.medicoNome;
    if (data.medicoCrm !== undefined) patch.medico_crm = data.medicoCrm;
    if (data.medicoUf !== undefined) patch.medico_uf = data.medicoUf;
    if (data.especialidade !== undefined) patch.especialidade = data.especialidade;
    if (data.consultorio !== undefined) patch.consultorio = data.consultorio;
    if (data.endereco !== undefined) patch.endereco = data.endereco;
    if (data.telefone !== undefined) patch.telefone = data.telefone;
    if (data.status && ["pendente", "emitido", "cancelado"].includes(data.status)) {
      patch.status = data.status;
      if (data.status === "emitido") patch.emitido_em = new Date().toISOString();
    }
    const { error } = await supabase
      .from("encaminhamentos")
      .update(patch as never)
      .eq("id", data.id);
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
    return { encontrado: true as const, emitido: true as const, ...(linha as Encaminhamento) };
  });

/**
 * Valida (libera QR/código na consulta) ou revoga — equipe, igual aos atestados.
 * status "emitido" = validado publicamente.
 */
export const definirStatusEncaminhamento = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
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

/** Atalho: validar documento (libera QR/código). */
export const emitirEncaminhamento = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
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
      .eq("cliente_id", context.userId)
      .maybeSingle();
    if (!linha) return null;
    const enc = linha as Encaminhamento;
    return {
      campos: enc,
      pago: enc.pagamento_status === "pago",
      validado: enc.status === "emitido",
    };
  });
