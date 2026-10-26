import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin, exigirEquipe } from "./atestados.server";
import { ehCodigoEncaminhamento } from "./codigo-documento";

export type Cupom = {
  id: string;
  codigo: string;
  percentual: number;
  max_usos: number | null;
  usos: number;
  ativo: boolean;
  valido_ate: string | null;
  titulo: string;
  created_at: string;
};

export type MeuCupom = {
  id: string;
  codigo: string;
  percentual: number;
  titulo: string;
  valido_ate: string | null;
  disponivel: boolean;
  desconto_reais: number | null;
  pedido_codigo: string | null;
  resgatado_em: string;
  usado_em: string | null;
};

const MSG_MIGRATION = "Rode a migration 0022_cupons no Supabase.";

function isMissing(err: { message?: string; code?: string } | null) {
  return /relation|does not exist|cupons/i.test(err?.message ?? "") || err?.code === "42P01";
}

function limparCodigo(v: unknown) {
  return String(v ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
}

function limpar(v: unknown, max = 200) {
  return String(v ?? "")
    .trim()
    .slice(0, max);
}

function cupomValido(c: Cupom) {
  if (!c.ativo) throw new Error("Este cupom está desativado.");
  if (c.valido_ate && new Date(c.valido_ate).getTime() < Date.now()) {
    throw new Error("Este cupom expirou.");
  }
  if (c.max_usos != null && c.usos >= c.max_usos) {
    throw new Error("Cupom esgotado (limite de usos).");
  }
}

/** Admin: lista cupons. */
export const listarCuponsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data, error } = await supabase
      .from("cupons")
      .select("id,codigo,percentual,max_usos,usos,ativo,valido_ate,titulo,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      if (isMissing(error)) throw new Error(MSG_MIGRATION);
      throw new Error(error.message);
    }
    return (data ?? []) as Cupom[];
  });

/** Admin: cria cupom. */
export const criarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    codigo?: string;
    percentual: number;
    maxUsos?: number | null;
    validoAte?: string | null;
    titulo?: string;
  }) => ({
    codigo: limparCodigo(input?.codigo) || gerarCodigo(),
    percentual: Math.min(100, Math.max(1, Math.round(Number(input?.percentual) || 0))),
    maxUsos:
      input?.maxUsos == null || Number(input.maxUsos) <= 0
        ? null
        : Math.max(1, Math.round(Number(input.maxUsos))),
    validoAte: input?.validoAte ? limpar(input.validoAte, 40) : null,
    titulo: limpar(input?.titulo, 120),
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (!data.percentual) throw new Error("Informe o percentual de desconto (1–100).");
    const supabase = await clienteAdmin();
    const { data: row, error } = await supabase
      .from("cupons")
      .insert({
        codigo: data.codigo,
        percentual: data.percentual,
        max_usos: data.maxUsos,
        valido_ate: data.validoAte || null,
        titulo: data.titulo,
        ativo: true,
        created_by: context.userId,
      } as never)
      .select("id,codigo,percentual,max_usos,usos,ativo,valido_ate,titulo,created_at")
      .maybeSingle();
    if (error) {
      if (isMissing(error)) throw new Error(MSG_MIGRATION);
      if (/unique|duplicate/i.test(error.message)) throw new Error("Já existe um cupom com esse código.");
      throw new Error(error.message);
    }
    return row as Cupom;
  });

function gerarCodigo() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "VD";
  for (let i = 0; i < 6; i++) s += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  return s;
}

/** Admin: ativa/desativa ou apaga. */
export const atualizarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; ativo?: boolean; apagar?: boolean }) => ({
    id: limpar(input?.id, 40),
    ativo: input?.ativo,
    apagar: !!input?.apagar,
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (!data.id) throw new Error("Cupom inválido.");
    const supabase = await clienteAdmin();
    if (data.apagar) {
      const { error } = await supabase.from("cupons").delete().eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    if (data.ativo === undefined) throw new Error("Nada para atualizar.");
    const { error } = await supabase
      .from("cupons")
      .update({ ativo: data.ativo } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Paciente: lista cupons resgatados. */
export const listarMeusCupons = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await clienteAdmin();
    const { data, error } = await supabase
      .from("cupons_resgates")
      .select("id,desconto_reais,pedido_codigo,created_at,usado_em,cupom:cupons(codigo,percentual,titulo,valido_ate,ativo)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      if (isMissing(error)) return [] as MeuCupom[];
      throw new Error(error.message);
    }
    type Row = {
      id: string;
      desconto_reais: number | null;
      pedido_codigo: string | null;
      created_at: string;
      usado_em: string | null;
      cupom:
        | { codigo: string; percentual: number; titulo: string; valido_ate: string | null; ativo: boolean }
        | { codigo: string; percentual: number; titulo: string; valido_ate: string | null; ativo: boolean }[]
        | null;
    };
    return ((data ?? []) as Row[]).map((r) => {
      const c = Array.isArray(r.cupom) ? r.cupom[0] : r.cupom;
      const expirado = c?.valido_ate ? new Date(c.valido_ate).getTime() < Date.now() : false;
      return {
        id: r.id,
        codigo: c?.codigo ?? "—",
        percentual: Number(c?.percentual ?? 0),
        titulo: c?.titulo ?? "",
        valido_ate: c?.valido_ate ?? null,
        disponivel: !r.usado_em && !!c?.ativo && !expirado,
        desconto_reais: r.desconto_reais != null ? Number(r.desconto_reais) : null,
        pedido_codigo: r.pedido_codigo,
        resgatado_em: r.created_at,
        usado_em: r.usado_em,
      } satisfies MeuCupom;
    });
  });

/** Paciente: resgata cupom (guarda pra usar no pagamento). */
export const resgatarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({ codigo: limparCodigo(input?.codigo) }))
  .handler(async ({ data, context }) => {
    if (!data.codigo) throw new Error("Informe o código do cupom.");
    const supabase = await clienteAdmin();
    const { data: row, error } = await supabase
      .from("cupons")
      .select("id,codigo,percentual,max_usos,usos,ativo,valido_ate,titulo,created_at")
      .eq("codigo", data.codigo)
      .maybeSingle();
    if (error) {
      if (isMissing(error)) throw new Error(MSG_MIGRATION);
      throw new Error(error.message);
    }
    if (!row) throw new Error("Cupom não encontrado.");
    const cupom = row as Cupom;
    cupomValido(cupom);

    const { error: insErr } = await supabase.from("cupons_resgates").insert({
      cupom_id: cupom.id,
      user_id: context.userId,
    } as never);
    if (insErr) {
      if (/unique|duplicate/i.test(insErr.message)) {
        throw new Error("Você já resgatou este cupom.");
      }
      throw new Error(insErr.message);
    }
    return {
      codigo: cupom.codigo,
      percentual: cupom.percentual,
      titulo: cupom.titulo,
    };
  });

/**
 * Aplica % de desconto no pedido (atestado ou encaminhamento) antes do Pix.
 * Se `cupomCodigo` vier vazio, usa o primeiro resgate disponível do usuário.
 */
export const aplicarCupomPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { pedidoCodigo: string; cupomCodigo?: string }) => ({
    pedidoCodigo: limpar(input?.pedidoCodigo, 40).toUpperCase(),
    cupomCodigo: limparCodigo(input?.cupomCodigo),
  }))
  .handler(async ({ data, context }) => {
    if (!data.pedidoCodigo) throw new Error("Pedido inválido.");
    const supabase = await clienteAdmin();

    // Resolve cupom + resgate.
    let cupom: Cupom;
    let resgateId: string;

    if (data.cupomCodigo) {
      const { data: cRow, error } = await supabase
        .from("cupons")
        .select("id,codigo,percentual,max_usos,usos,ativo,valido_ate,titulo,created_at")
        .eq("codigo", data.cupomCodigo)
        .maybeSingle();
      if (error) {
        if (isMissing(error)) throw new Error(MSG_MIGRATION);
        throw new Error(error.message);
      }
      if (!cRow) throw new Error("Cupom não encontrado.");
      cupom = cRow as Cupom;
      cupomValido(cupom);

      const { data: reg } = await supabase
        .from("cupons_resgates")
        .select("id,usado_em")
        .eq("cupom_id", cupom.id)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (reg && (reg as { usado_em: string | null }).usado_em) {
        throw new Error("Você já usou este cupom.");
      }
      if (!reg) {
        const { data: novo, error: insErr } = await supabase
          .from("cupons_resgates")
          .insert({ cupom_id: cupom.id, user_id: context.userId } as never)
          .select("id")
          .maybeSingle();
        if (insErr) throw new Error(insErr.message);
        resgateId = (novo as { id: string }).id;
      } else {
        resgateId = (reg as { id: string }).id;
      }
    } else {
      const { data: regs, error } = await supabase
        .from("cupons_resgates")
        .select("id,cupom:cupons(id,codigo,percentual,max_usos,usos,ativo,valido_ate,titulo,created_at)")
        .eq("user_id", context.userId)
        .is("usado_em", null)
        .order("created_at", { ascending: true })
        .limit(10);
      if (error) {
        if (isMissing(error)) throw new Error(MSG_MIGRATION);
        throw new Error(error.message);
      }
      type R = {
        id: string;
        cupom: Cupom | Cupom[] | null;
      };
      const ok = ((regs ?? []) as R[])
        .map((r) => ({ id: r.id, cupom: Array.isArray(r.cupom) ? r.cupom[0] : r.cupom }))
        .find((r) => {
          if (!r.cupom) return false;
          try {
            cupomValido(r.cupom);
            return true;
          } catch {
            return false;
          }
        });
      if (!ok?.cupom) throw new Error("Nenhum cupom disponível. Resgate um código na sua conta.");
      cupom = ok.cupom;
      resgateId = ok.id;
    }

    const pct = Number(cupom.percentual);
    const tabela = ehCodigoEncaminhamento(data.pedidoCodigo) ? "encaminhamentos" : "atestados";

    // Um cupom por pedido — evita empilhar % até R$ 1.
    const { data: jaNoPedido } = await supabase
      .from("cupons_resgates")
      .select("id")
      .eq("pedido_codigo", data.pedidoCodigo)
      .maybeSingle();
    if (jaNoPedido) throw new Error("Este pedido já tem cupom aplicado.");

    const { data: ped, error: pedErr } = await supabase
      .from(tabela)
      .select("id,valor,cliente_id,pagamento_id,pagamento_status")
      .eq("codigo", data.pedidoCodigo)
      .maybeSingle();
    if (pedErr) throw new Error(pedErr.message);
    const p = ped as {
      id: string;
      valor: number;
      cliente_id: string | null;
      pagamento_id: string | null;
      pagamento_status: string;
    } | null;
    if (!p || p.cliente_id !== context.userId) throw new Error("Pedido não encontrado.");
    if (p.pagamento_id || p.pagamento_status === "pago") {
      throw new Error("Este pedido já tem pagamento — cupom não pode ser aplicado.");
    }

    const valorAtual = Number(p.valor);
    if (!(valorAtual > 1)) throw new Error("Valor do pedido muito baixo para cupom.");
    const desconto = Math.floor(valorAtual * (pct / 100) * 100) / 100;
    const desconto2 = Math.min(desconto, Math.max(0, valorAtual - 1));
    if (desconto2 <= 0) throw new Error("Desconto inválido.");
    const novoValor = Math.round((valorAtual - desconto2) * 100) / 100;

    // Marca o resgate primeiro (só 1 linha com usado_em null vence a corrida).
    const { data: marcado, error: upReg } = await supabase
      .from("cupons_resgates")
      .update({
        usado_em: new Date().toISOString(),
        pedido_codigo: data.pedidoCodigo,
        desconto_reais: desconto2,
      } as never)
      .eq("id", resgateId)
      .is("usado_em", null)
      .select("id")
      .maybeSingle();
    if (upReg) throw new Error(upReg.message);
    if (!marcado) throw new Error("Cupom já foi usado.");

    const { error: upPed } = await supabase
      .from(tabela)
      .update({ valor: novoValor } as never)
      .eq("id", p.id);
    if (upPed) throw new Error(upPed.message);

    let usosQ = supabase
      .from("cupons")
      .update({ usos: Number(cupom.usos) + 1 } as never)
      .eq("id", cupom.id);
    if (cupom.max_usos != null) usosQ = usosQ.lt("usos", cupom.max_usos);
    await usosQ;

    return {
      desconto: desconto2,
      valor: novoValor,
      percentual: pct,
      codigo: cupom.codigo,
    };
  });
