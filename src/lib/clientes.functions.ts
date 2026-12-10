import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin } from "./atestados.server";
import { TAXA_SAQUE_PIX } from "./saque";

export type Saque = {
  id: string;
  valor: number;
  chave_tipo: string;
  chave_pix: string;
  documento: string;
  status: string;
  created_at: string;
};

async function chaveHubpayParaSaque(
  supabase: Awaited<ReturnType<typeof clienteAdmin>>,
  valorReais?: number,
) {
  const { resolverChaveHubpaySaque } = await import("./pagamentos.server");
  return resolverChaveHubpaySaque(async () => {
    const { data } = await supabase.from("operadores").select("gateway_api_key").eq("ativo", true).limit(20);
    return ((data ?? []) as { gateway_api_key: string | null }[])
      .map((o) => String(o.gateway_api_key ?? "").trim())
      .filter((k) => k.length > 8);
  }, valorReais);
}

/** Solicita saque do saldo de indicações via Pix (mínimo R$ 15 líquidos; taxa R$ 1 no débito). */
export const solicitarSaque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { valor: number; chaveTipo: string; chavePix: string; documento: string }) => ({
    valor: Number(input?.valor ?? 0),
    chaveTipo: String(input?.chaveTipo ?? "CPF").slice(0, 20),
    chavePix: String(input?.chavePix ?? "").slice(0, 140),
    documento: String(input?.documento ?? "").slice(0, 18),
  }))
  .handler(async ({ data, context }) => {
    // A função do banco valida saldo/mínimo e debita de forma atômica com o usuário logado.
    const { data: saqueId, error } = await context.supabase.rpc("solicitar_saque", {
      p_valor: data.valor,
      p_chave_tipo: data.chaveTipo,
      p_chave_pix: data.chavePix,
      p_documento: data.documento.replace(/\D/g, ""),
    });
    if (error) throw new Error(error.message);
    const id = String(saqueId ?? "");
    if (!id) return { ok: true, enviadoHubpay: false };

    // Dispara o Pix na hora (sem depender de clique no admin). Se falhar, fica pendente.
    try {
      const supabase = await clienteAdmin();
      const { data: trava, error: eTrava } = await supabase
        .from("saques")
        .update({ status: "processando" } as never)
        .eq("id", id)
        .eq("status", "pendente")
        .select("id,valor,chave_tipo,chave_pix,documento")
        .maybeSingle();
      if (eTrava || !trava) return { ok: true, enviadoHubpay: false };

      const s = trava as {
        id: string;
        valor: number;
        chave_tipo: string;
        chave_pix: string;
        documento: string;
      };
      const { enviarSaquePix, situacaoLocal } = await import("./pagamentos.server");
      const valorEnviar = Number(s.valor);
      const apiKey = await chaveHubpayParaSaque(supabase, valorEnviar);
      const r = await enviarSaquePix({
        saqueId: s.id,
        valor: valorEnviar,
        chaveTipo: s.chave_tipo,
        chavePix: s.chave_pix,
        documento: s.documento,
        apiKey,
      });
      const st = situacaoLocal(r.status);
      if (st === "pago") {
        await supabase.from("saques").update({ status: "pago" } as never).eq("id", s.id);
      } else if (st === "cancelado" || st === "expirado") {
        await supabase.from("saques").update({ status: "recusado" } as never).eq("id", s.id);
      }
      return { ok: true, enviadoHubpay: true, statusHubpay: r.status };
    } catch (e) {
      console.error("[solicitar-saque-hubpay]", e);
      try {
        const supabase = await clienteAdmin();
        await supabase
          .from("saques")
          .update({ status: "pendente" } as never)
          .eq("id", id)
          .eq("status", "processando");
      } catch {
        /* ignore */
      }
      return {
        ok: true,
        enviadoHubpay: false,
        aviso:
          e instanceof Error
            ? e.message
            : "Saque registrado; a Hub Pay não enviou o Pix agora.",
      };
    }
  });

/** Lista de saques para a equipe (admin). */
export const listarSaques = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data } = await supabase
      .from("saques")
      .select("id,valor,chave_tipo,chave_pix,documento,status,created_at,cliente_id")
      .order("created_at", { ascending: false })
      .limit(200);
    const linhas = (data ?? []) as (Saque & { cliente_id: string })[];
    const ids = [...new Set(linhas.map((s) => s.cliente_id))];
    const { data: cls } = ids.length
      ? await supabase.from("clientes").select("user_id,nome,email").in("user_id", ids)
      : { data: [] };
    const mapa = new Map(
      ((cls ?? []) as { user_id: string; nome: string | null; email: string | null }[]).map((c) => [
        c.user_id,
        c.nome ?? c.email ?? "Cliente",
      ]),
    );
    return linhas.map((s) => ({
      ...s,
      valor: Number(s.valor),
      cliente: mapa.get(s.cliente_id) ?? "Cliente",
    }));
  });

/** Marca um saque como pago ou recusado (recusado estorna o saldo automaticamente). */
export const atualizarSaque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: string }) => ({
    id: String(input?.id ?? ""),
    status: String(input?.status ?? ""),
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (!["pago", "recusado"].includes(data.status)) throw new Error("Status inválido.");
    const supabase = await clienteAdmin();
    const { error } = await supabase
      .from("saques")
      .update({ status: data.status } as never)
      .eq("id", data.id)
      .in("status", ["pendente", "processando"]);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Envia o saque pendente automaticamente pela Hub Pay; o aviso do gateway confirma ou estorna. */
export const pagarSaqueHubpay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    // Trava atômica: só um clique consegue passar o saque para "processando".
    const { data: linha, error } = await supabase
      .from("saques")
      .update({ status: "processando" } as never)
      .eq("id", data.id)
      .eq("status", "pendente")
      .select("id,valor,chave_tipo,chave_pix,documento")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) throw new Error("Esse saque já foi processado.");
    const s = linha as { id: string; valor: number; chave_tipo: string; chave_pix: string; documento: string };
    const { enviarSaquePix, situacaoLocal } = await import("./pagamentos.server");

    // saques.valor = bruto debitado (ex.: 16). Enviar o bruto: a HubPay desconta a taxa do Pix
    // (ex.: cai R$ 15). Se subtrairmos a taxa aqui E a HubPay descontar de novo, vira R$ 2.
    const valorEnviar = Number(s.valor);
    if (!(valorEnviar > TAXA_SAQUE_PIX)) throw new Error("Valor de saque inválido.");

    try {
      const apiKey = await chaveHubpayParaSaque(supabase, valorEnviar);
      const r = await enviarSaquePix({
        saqueId: s.id,
        valor: valorEnviar,
        chaveTipo: s.chave_tipo,
        chavePix: s.chave_pix,
        documento: s.documento,
        apiKey,
      });
      if (situacaoLocal(r.status) === "pago") {
        await supabase
          .from("saques")
          .update({ status: "pago" } as never)
          .eq("id", s.id);
      } else if (situacaoLocal(r.status) === "cancelado" || situacaoLocal(r.status) === "expirado") {
        await supabase
          .from("saques")
          .update({ status: "recusado" } as never)
          .eq("id", s.id);
      }
      // PENDING: fica "processando" até o webhook (ou até alguém sincronizar).
      return { ok: true, statusHubpay: r.status };
    } catch (e) {
      // Gateway recusou na hora: volta para pendente (nada foi transferido).
      await supabase
        .from("saques")
        .update({ status: "pendente" } as never)
        .eq("id", s.id);
      throw e;
    }
  });

/** Confere na HubPay um saque preso em "processando" e atualiza pago/recusado. */
export const sincronizarSaqueHubpay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data: linha, error } = await supabase
      .from("saques")
      .select("id,status")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) throw new Error("Saque não encontrado.");
    const atual = String((linha as { status: string }).status);
    if (atual !== "processando" && atual !== "pendente") {
      return { ok: true, status: atual, mensagem: "Saque já finalizado." };
    }
    const { consultarStatusSaqueHubpay, situacaoLocal } = await import("./pagamentos.server");
    const apiKey = await chaveHubpayParaSaque(supabase);
    const remoto = await consultarStatusSaqueHubpay(data.id, apiKey);
    if (!remoto.encontrado) {
      // Não existe na HubPay: solta a trava pra poder clicar "Pagar via Hub Pay" de novo.
      if (atual === "processando") {
        await supabase
          .from("saques")
          .update({ status: "pendente" } as never)
          .eq("id", data.id)
          .eq("status", "processando");
        return {
          ok: true,
          status: "pendente",
          mensagem: "Não achou na Hub Pay. Voltou pra pendente — pode pagar de novo.",
        };
      }
      throw new Error("Hub Pay ainda não tem esse saque. Clique em Pagar via Hub Pay.");
    }
    const st = situacaoLocal(remoto.status);
    if (st === "pago") {
      await supabase
        .from("saques")
        .update({ status: "pago" } as never)
        .eq("id", data.id)
        .in("status", ["pendente", "processando"]);
      return { ok: true, status: "pago", mensagem: "Pix confirmado na Hub Pay — marcado como pago." };
    }
    if (st === "cancelado" || st === "expirado") {
      await supabase
        .from("saques")
        .update({ status: "recusado" } as never)
        .eq("id", data.id)
        .in("status", ["pendente", "processando"]);
      return { ok: true, status: "recusado", mensagem: "Hub Pay recusou — saque marcado como recusado." };
    }
    return {
      ok: true,
      status: atual,
      mensagem: `Hub Pay ainda em ${remoto.status}. Continua processando.`,
    };
  });

function novoCodigo() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 7; i++) s += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  return s;
}

/** Cria (se ainda não existir) a conta de paciente do usuário logado. */
export const garantirCliente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ref?: string | null }) => ({
    ref: String(input?.ref ?? "")
      .trim()
      .toUpperCase()
      .slice(0, 12),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const { data: existente } = await supabase
      .from("clientes")
      .select("user_id,indicado_por")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existente) {
      // Conta já existe sem indicador: vincula à ref do cookie (sempre a PRIMEIRA). Depois não troca.
      const ex = existente as { user_id: string; indicado_por: string | null };
      if (!ex.indicado_por && data.ref) {
        const { data: ind } = await supabase
          .from("clientes")
          .select("user_id")
          .eq("codigo_indicacao", data.ref)
          .maybeSingle();
        const idInd = (ind as { user_id: string } | null)?.user_id;
        if (idInd && idInd !== context.userId) {
          await supabase
            .from("clientes")
            .update({ indicado_por: idInd } as never)
            .eq("user_id", context.userId)
            .is("indicado_por", null);
        }
      }
      return { ok: true, criado: false };
    }

    // Membros da equipe não viram clientes.
    const { data: papeis } = await supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if ((papeis ?? []).length) return { ok: false, criado: false };

    const { data: u } = await supabase.auth.admin.getUserById(context.userId);
    const meta = (u.user?.user_metadata ?? {}) as { full_name?: string; name?: string; nome?: string };

    let indicadoPor: string | null = null;
    if (data.ref) {
      const { data: ind } = await supabase
        .from("clientes")
        .select("user_id")
        .eq("codigo_indicacao", data.ref)
        .maybeSingle();
      indicadoPor = (ind as { user_id: string } | null)?.user_id ?? null;
    }

    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const { error } = await supabase.from("clientes").insert({
        user_id: context.userId,
        nome: meta.full_name ?? meta.name ?? meta.nome ?? null,
        email: u.user?.email ?? null,
        codigo_indicacao: novoCodigo(),
        indicado_por: indicadoPor,
        // Conta nova: 10% de desconto de boas-vindas (promessa do modal).
        desconto_cupom_pct: 10,
      } as never);
      if (!error) return { ok: true, criado: true };
      if (!String(error.message).includes("codigo_indicacao")) break;
    }
    return { ok: false, criado: false };
  });

/** Liga um pedido recém-criado à conta do paciente logado. */
export const vincularAtestado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const { data: pedido } = await supabase
      .from("atestados")
      .select("id,email,cliente_id")
      .eq("codigo", data.codigo)
      .maybeSingle();
    const p = pedido as { id: string; email: string | null; cliente_id: string | null } | null;
    if (!p) return { ok: false };
    if (!p.cliente_id) {
      // Só vincula se o e-mail do pedido bater com o da conta logada (ou se o pedido não tiver e-mail).
      const emailPedido = String(p.email ?? "").trim().toLowerCase();
      let emailConta = String((context.claims as { email?: string } | null)?.email ?? "")
        .trim()
        .toLowerCase();
      if (!emailConta) {
        const { data: u } = await supabase.auth.admin.getUserById(context.userId);
        emailConta = String(u.user?.email ?? "").trim().toLowerCase();
      }
      if (emailPedido && emailConta && emailPedido !== emailConta) {
        return { ok: false };
      }
      await supabase
        .from("atestados")
        .update({ cliente_id: context.userId } as never)
        .eq("id", p.id)
        .is("cliente_id", null);
    }
    // Copia os dados preenchidos no pedido para a conta e para o nome da conversa,
    // assim o painel mostra o nome real do paciente ao lado da conta.
    const { data: at } = await supabase
      .from("atestados")
      .select("paciente_nome,email,telefone")
      .eq("codigo", data.codigo)
      .eq("cliente_id", context.userId)
      .maybeSingle();
    const nome = String((at as { paciente_nome?: string } | null)?.paciente_nome ?? "")
      .trim()
      .slice(0, 120);
    if (nome) {
      const email = String((at as { email?: string } | null)?.email ?? "")
        .trim()
        .slice(0, 120);
      await supabase
        .from("clientes")
        .update({ nome, ...(email ? { email } : {}) } as never)
        .eq("user_id", context.userId);
      await supabase
        .from("conversas")
        .update({ nome } as never)
        .eq("cliente_id", context.userId);
    }
    return { ok: true };
  });

/** Usa o saldo de indicações como desconto no pedido (antes de gerar o Pix). */
export const aplicarCredito = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const [{ data: cli }, { data: cfg }, { data: at }] = await Promise.all([
      supabase.from("clientes").select("saldo").eq("user_id", context.userId).maybeSingle(),
      supabase.from("site_config").select("indicacao_minimo").limit(1).maybeSingle(),
      supabase
        .from("atestados")
        .select("id,valor,credito_usado,cliente_id,pagamento_id,pagamento_status")
        .eq("codigo", data.codigo)
        .maybeSingle(),
    ]);
    const saldo = Number((cli as { saldo: number } | null)?.saldo ?? 0);
    const minimo = Number((cfg as { indicacao_minimo: number } | null)?.indicacao_minimo ?? 15);
    const a = at as {
      id: string;
      valor: number;
      credito_usado: number;
      cliente_id: string | null;
      pagamento_id: string | null;
      pagamento_status: string;
    } | null;
    if (!a || a.cliente_id !== context.userId) throw new Error("Pedido não encontrado.");
    if (a.pagamento_id || a.pagamento_status === "pago" || Number(a.credito_usado) > 0)
      return { desconto: Number(a.credito_usado), valor: Number(a.valor) };
    if (saldo < minimo) throw new Error(`Saldo mínimo para usar: R$ ${minimo.toFixed(2)}`);
    // Mantém pelo menos R$ 1,00 para o Pix.
    const desconto = Math.min(saldo, Math.max(0, Number(a.valor) - 1));
    const desconto2 = Math.floor(desconto * 100) / 100;
    if (desconto2 <= 0) return { desconto: 0, valor: Number(a.valor) };
    const novoValor = Math.round((Number(a.valor) - desconto2) * 100) / 100;
    // Trava primeiro no pedido (credito_usado = 0 e sem pagamento_id) para evitar aplicação dupla concorrente.
    const { data: travado } = await supabase
      .from("atestados")
      .update({ valor: novoValor, credito_usado: desconto2 } as never)
      .eq("id", a.id)
      .eq("credito_usado", 0)
      .is("pagamento_id", null)
      .select("id")
      .maybeSingle();
    if (!travado) {
      return { desconto: Number(a.credito_usado), valor: Number(a.valor) };
    }
    const { data: debitado } = await supabase
      .from("clientes")
      .update({ saldo: Math.round((saldo - desconto2) * 100) / 100 } as never)
      .eq("user_id", context.userId)
      .eq("saldo", saldo)
      .gte("saldo", desconto2)
      .select("saldo")
      .maybeSingle();
    if (!debitado) {
      // Estorna o desconto no pedido se o saldo mudou em paralelo.
      await supabase
        .from("atestados")
        .update({ valor: Number(a.valor), credito_usado: 0 } as never)
        .eq("id", a.id);
      throw new Error("Seu saldo foi alterado. Recarregue e tente novamente.");
    }
    return { desconto: desconto2, valor: novoValor };
  });

export type DocumentoHistoricoItem = {
  id: string;
  titulo: string;
  canal: string;
  codigo_ref: string | null;
  operador_codigo: string | null;
  tem_pdf: boolean;
  pdf_anexo: string | null;
  finalizada_em: string;
};

export type MinhaConta = {
  nome: string | null;
  email: string | null;
  codigo: string;
  saldo: number;
  minimo: number;
  valorIndicacao: number;
  indicados: number;
  indicadosLista: { nome: string; desde: string; ganho: number; pedidos: number; atestados: number }[];
  ganhos: { valor: number; created_at: string }[];
  saques: Saque[];
  atestados: {
    codigo: string;
    status: string;
    pagamento_status: string;
    dias: number;
    valor: number;
    hospital: string | null;
    problema: string | null;
    created_at: string;
  }[];
  documentos: DocumentoHistoricoItem[];
};

export const minhaConta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MinhaConta | null> => {
    const supabase = await clienteAdmin();
    const { data: cli } = await supabase
      .from("clientes")
      .select("nome,email,codigo_indicacao,saldo")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!cli) return null;
    const c = cli as { nome: string | null; email: string | null; codigo_indicacao: string; saldo: number };
    const [{ data: cfg }, { count, data: inds }, { data: ganhos }, { data: ats }, { data: saqs }, docsRes] =
      await Promise.all([
        supabase.from("site_config").select("indicacao_minimo,indicacao_valor").limit(1).maybeSingle(),
        supabase
          .from("clientes")
          .select("user_id,nome,email,created_at", { count: "exact" })
          .eq("indicado_por", context.userId)
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("indicacoes_ganhos")
          .select("valor,created_at,indicado_id")
          .eq("indicador_id", context.userId)
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase
          .from("atestados")
          .select("codigo,status,pagamento_status,dias,valor,hospital,problema,created_at")
          .eq("cliente_id", context.userId)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("saques")
          .select("id,valor,chave_tipo,chave_pix,documento,status,created_at")
          .eq("cliente_id", context.userId)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("documentos_historico")
          .select("id,titulo,canal,codigo_ref,operador_codigo,pdf_anexo,finalizada_em")
          .eq("cliente_id", context.userId)
          .order("finalizada_em", { ascending: false })
          .limit(100),
      ]);
    const docs =
      docsRes.error || !docsRes.data
        ? []
        : (
            docsRes.data as {
              id: string;
              titulo: string;
              canal: string;
              codigo_ref: string | null;
              operador_codigo: string | null;
              pdf_anexo: string | null;
              finalizada_em: string;
            }[]
          ).map((d) => ({
            id: d.id,
            titulo: d.titulo,
            canal: d.canal,
            codigo_ref: d.codigo_ref,
            operador_codigo: d.operador_codigo,
            tem_pdf: Boolean(d.pdf_anexo),
            pdf_anexo: d.pdf_anexo,
            finalizada_em: d.finalizada_em,
          }));
    const conf = cfg as { indicacao_minimo: number; indicacao_valor: number } | null;
    // Conta quantos atestados cada indicado já fez.
    const idsIndicados = ((inds ?? []) as { user_id: string }[]).map((i) => i.user_id);
    const { data: atsIndicados } = idsIndicados.length
      ? await supabase.from("atestados").select("cliente_id").in("cliente_id", idsIndicados).limit(10000)
      : { data: [] as { cliente_id: string | null }[] };
    const porIndicado = new Map<string, number>();
    for (const a of (atsIndicados ?? []) as { cliente_id: string | null }[]) {
      if (a.cliente_id) porIndicado.set(a.cliente_id, (porIndicado.get(a.cliente_id) ?? 0) + 1);
    }
    return {
      nome: c.nome,
      email: c.email,
      codigo: c.codigo_indicacao,
      saldo: Number(c.saldo),
      minimo: Number(conf?.indicacao_minimo ?? 15),
      valorIndicacao: Number(conf?.indicacao_valor ?? 5),
      indicados: count ?? 0,
      indicadosLista: (
        (inds ?? []) as { user_id: string; nome: string | null; email: string | null; created_at: string }[]
      ).map((i) => {
        const g = ((ganhos ?? []) as { valor: number; indicado_id: string }[]).filter(
          (x) => x.indicado_id === i.user_id,
        );
        const base: string = i.nome?.trim() || (i.email ? (i.email.split("@")[0] ?? "") : "") || "Indicado";
        const partes = base.split(/\s+/);
        const nome =
          partes.length > 1 ? `${partes[0]} ${(partes[partes.length - 1] ?? "").charAt(0)}.` : base.slice(0, 3) + "***";
        return {
          nome,
          desde: i.created_at,
          pedidos: g.length,
          ganho: g.reduce((a, x) => a + Number(x.valor), 0),
          atestados: porIndicado.get(i.user_id) ?? 0,
        };
      }),
      ganhos: ((ganhos ?? []) as { valor: number; created_at: string }[]).map((g) => ({
        valor: Number(g.valor),
        created_at: g.created_at,
      })),
      atestados: ((ats ?? []) as MinhaConta["atestados"]).map((a) => ({ ...a, valor: Number(a.valor) })),
      saques: ((saqs ?? []) as unknown as Saque[]).map((s) => ({ ...s, valor: Number(s.valor) })),
      documentos: docs,
    };
  });

/** Dados completos de um atestado do próprio cliente (para ver/baixar após o pagamento). */
export const meuAtestado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input?.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("atestados")
      .select(
        "codigo,status,pagamento_status,paciente_nome,cpf,nascimento,endereco,cep,cidade,estado,hospital,dias,inicio_sintomas,cid,medico_nome,medico_crm,medico_uf,data_emissao,emitido_em,texto_corpo,modelo_id,extras",
      )
      .eq("codigo", data.codigo)
      .eq("cliente_id", context.userId)
      .maybeSingle();
    if (!linha) return null;
    const r = linha as Record<string, unknown>;
    const { MEDICO_PADRAO } = await import("./encaminhamento-tipos");
    // Respeita o médico salvo no pedido (operador Esther → Abdalla, etc.).
    if (!String(r["medico_nome"] ?? "").trim()) {
      r["medico_nome"] = MEDICO_PADRAO.medico_nome;
      r["medico_crm"] = MEDICO_PADRAO.medico_crm;
      r["medico_uf"] = MEDICO_PADRAO.medico_uf;
    }
    let modelo: Record<string, string | number | boolean | string[] | null> | null = null;
    if (r["modelo_id"]) {
      const { data: m } = await supabase
        .from("modelos_atestado")
        .select("*")
        .eq("id", r["modelo_id"] as string)
        .maybeSingle();
      if (m) {
        modelo = {
          ...(m as Record<string, string | number | boolean | string[] | null>),
          medico_nome: String(r["medico_nome"] ?? MEDICO_PADRAO.medico_nome),
          medico_crm: String(r["medico_crm"] ?? MEDICO_PADRAO.medico_crm),
          medico_uf: String(r["medico_uf"] ?? MEDICO_PADRAO.medico_uf),
        };
      }
    }
    // Liberado = Pix pago OU médico/admin já validou (documento original disponível).
    const liberado = r["pagamento_status"] === "pago" || r["status"] === "validado";
    return { campos: r as Record<string, string | number | null>, modelo, pago: liberado };
  });
