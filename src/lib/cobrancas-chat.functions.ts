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

    throw new Error("Cobranças no chat indisponíveis neste ambiente.");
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
    return [] as CobrancaChat[];
  });

export async function cobrancasPendentesDaConversa(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  conversaId: string,
): Promise<
  { codigo: string; valor: number; descricao: string; pago: boolean; pagamento_status: string }[]
> {
  return [];
}
