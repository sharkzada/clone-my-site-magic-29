import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirEquipe } from "./atestados.server";

export type CobrancaChat = {
  id: string;
  codigo: string;
  conversa_id: string;
  valor: number;
  descricao: string;
  pagamento_status: string;
  pix_qrcode: string | null;
  pix_copia_cola: string | null;
  pix_expira_em: string | null;
  pago_em: string | null;
  created_at: string;
};

function limpar(v: unknown, max = 200) {
  return String(v ?? "")
    .trim()
    .slice(0, max);
}

function gerarCodigoCobranca() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  return `COB-${s}`;
}

async function codigoOperadorDaSessao(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  claims: unknown,
  papeis: string[],
) {
  const email = String((claims as { email?: string } | null)?.email ?? "")
    .trim()
    .toLowerCase();
  if (!email) return papeis.includes("admin") ? "admin" : null;
  const { data } = await db.from("operadores").select("codigo").eq("email", email).maybeSingle();
  return ((data as { codigo?: string } | null)?.codigo as string) || (papeis.includes("admin") ? "admin" : null);
}

/** Médico/operador cria cobrança Pix na conversa (valor livre). */
export const criarCobrancaChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string; valor: number | string; descricao?: string }) => {
    const bruto = String(input.valor ?? "")
      .replace(",", ".")
      .replace(/[^\d.]/g, "");
    const valor = Math.round(Number(bruto) * 100) / 100;
    return {
      conversaId: limpar(input.conversaId, 40),
      valor,
      descricao: limpar(input.descricao, 120) || "Documento médico",
    };
  })
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    if (!data.conversaId) throw new Error("Conversa inválida.");
    if (!Number.isFinite(data.valor) || data.valor < 1) {
      throw new Error("Informe um valor de pelo menos R$ 1,00.");
    }
    if (data.valor > 5000) throw new Error("Valor máximo: R$ 5.000,00.");

    const db = await clienteAdmin();
    const { data: conversa } = await db
      .from("conversas")
      .select("id,nome,operador_codigo")
      .eq("id", data.conversaId)
      .maybeSingle();
    if (!conversa) throw new Error("Conversa não encontrada.");

    const opSessao = await codigoOperadorDaSessao(db, context.claims, papeis);
    const operador =
      (conversa as { operador_codigo?: string | null }).operador_codigo || opSessao || null;

    let codigo = gerarCodigoCobranca();
    for (let i = 0; i < 5; i++) {
      const { data: existe } = await db.from("cobrancas_chat").select("id").eq("codigo", codigo).maybeSingle();
      if (!existe) break;
      codigo = gerarCodigoCobranca();
    }

    const { data: row, error } = await db
      .from("cobrancas_chat")
      .insert({
        codigo,
        conversa_id: data.conversaId,
        valor: data.valor,
        descricao: data.descricao,
        operador_codigo: operador,
        pagamento_status: "nao_iniciado",
      } as never)
      .select("*")
      .maybeSingle();
    if (error || !row) {
      throw new Error(
        /relation|does not exist|cobrancas_chat/i.test(error?.message ?? "")
          ? "Rode a migration 0018_cobrancas_chat no Supabase."
          : error?.message || "Não foi possível criar a cobrança.",
      );
    }

    const valorFmt = data.valor.toFixed(2).replace(".", ",");
    await db.from("mensagens_chat").insert({
      conversa_id: data.conversaId,
      autor: "equipe",
      autor_nome: "Sistema",
      texto: `💳 Cobrança gerada: R$ ${valorFmt} — ${data.descricao}.\nToque em "Pagar agora" no card abaixo para abrir o Pix.`,
    } as never);
    await db
      .from("conversas")
      .update({ ultima_mensagem_em: new Date().toISOString() } as never)
      .eq("id", data.conversaId);

    return row as unknown as CobrancaChat;
  });

/** Lista cobranças da conversa (equipe). */
export const cobrancasDaConversaEquipe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string }) => ({
    conversaId: limpar(input.conversaId, 40),
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!data.conversaId) return [] as CobrancaChat[];
    const db = await clienteAdmin();
    const { data: rows, error } = await db
      .from("cobrancas_chat")
      .select("*")
      .eq("conversa_id", data.conversaId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      if (/relation|does not exist|cobrancas_chat/i.test(error.message)) return [];
      throw new Error(error.message);
    }
    return (rows ?? []) as unknown as CobrancaChat[];
  });

export async function cobrancasPendentesDaConversa(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  conversaId: string,
): Promise<
  { codigo: string; valor: number; descricao: string; pago: boolean; pagamento_status: string }[]
> {
  const { data, error } = await db
    .from("cobrancas_chat")
    .select("codigo,valor,descricao,pagamento_status")
    .eq("conversa_id", conversaId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error || !data) return [];
  return (data as { codigo: string; valor: number; descricao: string; pagamento_status: string }[]).map(
    (c) => ({
      codigo: c.codigo,
      valor: Number(c.valor),
      descricao: c.descricao,
      pagamento_status: c.pagamento_status,
      pago: c.pagamento_status === "pago",
    }),
  );
}
