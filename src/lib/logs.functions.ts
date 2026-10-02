import { exigir2fa } from "./exigir-2fa";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin, exigirEquipe } from "./atestados.server";

export type RegistroLog = {
  id: string;
  evento: string;
  descricao: string;
  nivel: string;
  ator_email: string | null;
  entidade: string | null;
  entidade_id: string | null;
  meta: Record<string, string | number | boolean | null>;
  created_at: string;
};

export const listarLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { busca?: string; nivel?: string; pagina?: number }) => ({
    busca: String(input.busca ?? "").slice(0, 80),
    nivel: String(input.nivel ?? "").slice(0, 20),
    pagina: Math.max(1, Number(input.pagina) || 1),
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const porPagina = 30;
    const de = (data.pagina - 1) * porPagina;
    let query = supabase
      .from("system_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(de, de + porPagina - 1);
    if (data.nivel) query = query.eq("nivel", data.nivel);
    if (data.busca) {
      const termo = `%${data.busca}%`;
      query = query.or(
        `evento.ilike.${termo},descricao.ilike.${termo},ator_email.ilike.${termo},entidade_id.ilike.${termo}`,
      );
    }
    const { data: linhas, count, error } = await query;
    if (error) throw new Error("Falha ao carregar os logs.");
    return {
      itens: (linhas ?? []) as unknown as RegistroLog[],
      total: count ?? 0,
      porPagina,
      pagina: data.pagina,
    };
  });

export const limparLogs = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
  .inputValidator((input: { dias?: number }) => ({
    dias: Math.min(365, Math.max(1, Number(input.dias) || 30)),
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const limite = new Date(Date.now() - data.dias * 86400000).toISOString();
    const { error } = await supabase.from("system_logs").delete().lt("created_at", limite);
    if (error) throw new Error("Não foi possível limpar os logs.");
    return { ok: true };
  });
