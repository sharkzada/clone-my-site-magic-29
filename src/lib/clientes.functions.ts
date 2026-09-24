import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin } from "./atestados.server";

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
    ref: String(input?.ref ?? "").trim().toUpperCase().slice(0, 12),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const { data: existente } = await supabase
      .from("clientes")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existente) return { ok: true };

    // Membros da equipe não viram clientes.
    const { data: papeis } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if ((papeis ?? []).length) return { ok: false };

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
      } as never);
      if (!error) return { ok: true };
      if (!String(error.message).includes("codigo_indicacao")) break;
    }
    return { ok: false };
  });

/** Liga um pedido recém-criado à conta do paciente logado. */
export const vincularAtestado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "").trim().slice(0, 16).toUpperCase(),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    await supabase
      .from("atestados")
      .update({ cliente_id: context.userId } as never)
      .eq("codigo", data.codigo)
      .is("cliente_id", null);
    return { ok: true };
  });

/** Usa o saldo de indicações como desconto no pedido (antes de gerar o Pix). */
export const aplicarCredito = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "").trim().slice(0, 16).toUpperCase(),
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
    await supabase
      .from("clientes")
      .update({ saldo: Math.round((saldo - desconto2) * 100) / 100 } as never)
      .eq("user_id", context.userId);
    await supabase
      .from("atestados")
      .update({ valor: novoValor, credito_usado: desconto2 } as never)
      .eq("id", a.id);
    return { desconto: desconto2, valor: novoValor };
  });

export type MinhaConta = {
  nome: string | null;
  email: string | null;
  codigo: string;
  saldo: number;
  minimo: number;
  valorIndicacao: number;
  indicados: number;
  ganhos: { valor: number; created_at: string }[];
  atestados: {
    codigo: string;
    status: string;
    pagamento_status: string;
    dias: number;
    valor: number;
    hospital: string | null;
    created_at: string;
  }[];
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
    const [{ data: cfg }, { count }, { data: ganhos }, { data: ats }] = await Promise.all([
      supabase.from("site_config").select("indicacao_minimo,indicacao_valor").limit(1).maybeSingle(),
      supabase
        .from("clientes")
        .select("user_id", { count: "exact", head: true })
        .eq("indicado_por", context.userId),
      supabase
        .from("indicacoes_ganhos")
        .select("valor,created_at")
        .eq("indicador_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("atestados")
        .select("codigo,status,pagamento_status,dias,valor,hospital,created_at")
        .eq("cliente_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    const conf = cfg as { indicacao_minimo: number; indicacao_valor: number } | null;
    return {
      nome: c.nome,
      email: c.email,
      codigo: c.codigo_indicacao,
      saldo: Number(c.saldo),
      minimo: Number(conf?.indicacao_minimo ?? 15),
      valorIndicacao: Number(conf?.indicacao_valor ?? 5),
      indicados: count ?? 0,
      ganhos: ((ganhos ?? []) as { valor: number; created_at: string }[]).map((g) => ({
        valor: Number(g.valor),
        created_at: g.created_at,
      })),
      atestados: ((ats ?? []) as MinhaConta["atestados"]).map((a) => ({ ...a, valor: Number(a.valor) })),
    };
  });
