import { clienteAdmin } from "./atestados.server";

export type NovoLog = {
  evento: string;
  descricao?: string;
  nivel?: "info" | "alerta" | "erro";
  ator_id?: string | null;
  ator_email?: string | null;
  entidade?: string | null;
  entidade_id?: string | null;
  meta?: Record<string, unknown>;
};

/** Registra um evento no sistema de logs. Nunca lança erro para não quebrar o fluxo principal. */
export async function registrarLog(log: NovoLog) {
  try {
    const supabase = await clienteAdmin();
    await supabase.from("system_logs").insert({
      evento: log.evento,
      descricao: log.descricao ?? "",
      nivel: log.nivel ?? "info",
      ator_id: log.ator_id ?? null,
      ator_email: log.ator_email ?? null,
      entidade: log.entidade ?? null,
      entidade_id: log.entidade_id ?? null,
      meta: log.meta ?? {},
    } as never);
  } catch (e) {
    console.error("[logs] falha ao registrar", e);
  }
}
