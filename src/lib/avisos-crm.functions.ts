import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin, exigirEquipe, exigirSessao2fa } from "./atestados.server";

export type AvisoCrm = {
  id: string;
  titulo: string;
  descricao: string;
  imagem: string | null;
  ativo: boolean;
  created_at: string;
  lido?: boolean;
};

function limpar(v: unknown, max = 500) {
  return String(v ?? "")
    .trim()
    .slice(0, max);
}

/** Só data URL de imagem raster ou https — bloqueia SVG/javascript. */
function imagemSegura(v: unknown): string | null {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s) && s.length <= 2_500_000) {
    return s.slice(0, 2_500_000);
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(s) && s.length <= 2000) return s.slice(0, 2000);
  throw new Error("Imagem inválida. Use PNG/JPEG/WebP/GIF ou URL https.");
}

const MSG_MIGRATION = "Rode a migration 0021_avisos_crm no Supabase.";

function isMissing(err: { message?: string } | null) {
  return /relation|does not exist|avisos_crm/i.test(err?.message ?? "");
}

/** Paciente: lista avisos ativos (+ se já leu). */
export const listarAvisosPaciente = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await clienteAdmin();
    const { data, error } = await supabase
      .from("avisos_crm")
      .select("id, titulo, descricao, imagem, ativo, created_at")
      .eq("ativo", true)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      if (isMissing(error)) return [] as AvisoCrm[];
      throw new Error(error.message);
    }
    const avisos = (data ?? []) as AvisoCrm[];
    if (avisos.length === 0) return avisos;

    const { data: lidos } = await supabase
      .from("avisos_crm_lidos")
      .select("aviso_id")
      .eq("user_id", context.userId)
      .in(
        "aviso_id",
        avisos.map((a) => a.id),
      );
    const set = new Set((lidos as { aviso_id: string }[] | null)?.map((l) => l.aviso_id) ?? []);
    return avisos.map((a) => ({ ...a, lido: set.has(a.id) }));
  });

/** Paciente: marca aviso como lido. */
export const marcarAvisoLido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: limpar(input?.id, 40) }))
  .handler(async ({ data, context }) => {
    if (!data.id) throw new Error("Aviso inválido.");
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("avisos_crm_lidos").upsert(
      {
        aviso_id: data.id,
        user_id: context.userId,
        lido_em: new Date().toISOString(),
      } as never,
      { onConflict: "aviso_id,user_id" },
    );
    if (error && !isMissing(error)) throw new Error(error.message);
    return { ok: true };
  });

/** Equipe: lista todos (ativos e inativos). */
export const listarAvisosAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data, error } = await supabase
      .from("avisos_crm")
      .select("id, titulo, descricao, imagem, ativo, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      if (isMissing(error)) throw new Error(MSG_MIGRATION);
      throw new Error(error.message);
    }
    return (data ?? []) as AvisoCrm[];
  });

/** Admin: cria aviso. */
export const criarAvisoCrm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { titulo: string; descricao?: string; imagem?: string | null }) => ({
    titulo: limpar(input?.titulo, 120),
    descricao: limpar(input?.descricao, 2000),
    imagem: imagemSegura(input?.imagem),
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    await exigirSessao2fa(context.userId);
    if (!data.titulo) throw new Error("Informe o título.");
    const supabase = await clienteAdmin();
    const { data: row, error } = await supabase
      .from("avisos_crm")
      .insert({
        titulo: data.titulo,
        descricao: data.descricao,
        imagem: data.imagem,
        ativo: true,
        created_by: context.userId,
      } as never)
      .select("id, titulo, descricao, imagem, ativo, created_at")
      .maybeSingle();
    if (error) {
      if (isMissing(error)) throw new Error(MSG_MIGRATION);
      throw new Error(error.message);
    }
    return row as AvisoCrm;
  });

/** Admin: ativa/desativa ou apaga. */
export const atualizarAvisoCrm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; ativo?: boolean; apagar?: boolean }) => ({
    id: limpar(input?.id, 40),
    ativo: input?.ativo,
    apagar: !!input?.apagar,
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    await exigirSessao2fa(context.userId);
    if (!data.id) throw new Error("Aviso inválido.");
    const supabase = await clienteAdmin();
    if (data.apagar) {
      const { error } = await supabase.from("avisos_crm").delete().eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    if (data.ativo === undefined) throw new Error("Nada para atualizar.");
    const { error } = await supabase
      .from("avisos_crm")
      .update({ ativo: data.ativo } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
