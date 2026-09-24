import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { exigirEquipe } from "./atestados.server";

export type ClarityMetrica = {
  metricName: string;
  information: Record<string, string>[];
};

export type ClarityResposta = {
  ok: boolean;
  erro?: string;
  dias: number;
  metricas: ClarityMetrica[];
};

/**
 * Lê as métricas agregadas da Data Export API do Microsoft Clarity.
 * Limites do próprio Clarity: no máximo 3 dias de histórico e 10 chamadas por dia.
 */
export const carregarClarity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { dias?: number; dimensao?: string }) => ({
    dias: Math.min(3, Math.max(1, Math.round(Number(input?.dias) || 1))),
    dimensao: String(input?.dimensao ?? "").slice(0, 30),
  }))
  .handler(async ({ data, context }): Promise<ClarityResposta> => {
    await exigirEquipe(context.supabase, context.userId);

    const token = process.env["CLARITY_API_TOKEN"];
    if (!token) {
      return {
        ok: false,
        dias: data.dias,
        metricas: [],
        erro: "Token da API do Clarity não configurado.",
      };
    }

    const url = new URL("https://www.clarity.ms/export-data/api/v1/project-live-insights");
    url.searchParams.set("numOfDays", String(data.dias));
    if (data.dimensao) url.searchParams.set("dimension1", data.dimensao);

    let resposta: Response;
    try {
      resposta = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      return {
        ok: false,
        dias: data.dias,
        metricas: [],
        erro: "Não foi possível falar com o Clarity agora.",
      };
    }

    if (resposta.status === 401 || resposta.status === 403) {
      return {
        ok: false,
        dias: data.dias,
        metricas: [],
        erro: "Token do Clarity inválido ou sem permissão.",
      };
    }
    if (resposta.status === 429) {
      return {
        ok: false,
        dias: data.dias,
        metricas: [],
        erro: "Limite diário do Clarity atingido (10 consultas por dia). Tente novamente amanhã.",
      };
    }
    if (!resposta.ok) {
      return {
        ok: false,
        dias: data.dias,
        metricas: [],
        erro: `O Clarity respondeu com erro (${resposta.status}).`,
      };
    }

    const bruto = (await resposta.json()) as unknown;
    const metricas = Array.isArray(bruto)
      ? (bruto as ClarityMetrica[]).filter((m) => m && typeof m.metricName === "string")
      : [];

    return { ok: true, dias: data.dias, metricas };
  });
