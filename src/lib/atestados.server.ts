import type { SupabaseClient } from "@supabase/supabase-js";
import { estaVerificado } from "./admin-sessao.server";

export async function clienteAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function papeisDoUsuario(_supabase: SupabaseClient, userId: string) {
  // Sempre service_role: policy com is_staff() em user_roles pode falhar/recursar no client.
  const admin = await clienteAdmin();
  const { data } = await admin.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).map((r: { role: string }) => r.role);
}

export async function exigirEquipe(supabase: SupabaseClient, userId: string) {
  const papeis = await papeisDoUsuario(supabase, userId);
  if (!papeis.includes("admin") && !papeis.includes("operador")) {
    throw new Error("Acesso restrito à equipe.");
  }
  // 2FA de sessão NÃO é exigido no fluxo médico (editar/validar/chat).
  // Só Integrações e Avisos pedem o código (ver exigirSessao2fa).
  return papeis;
}

export async function exigirAdmin(supabase: SupabaseClient, userId: string) {
  const papeis = await exigirEquipe(supabase, userId);
  if (!papeis.includes("admin")) throw new Error("Somente administradores podem fazer isso.");
  return papeis;
}

/** Só para abas sensíveis (Integrações / Avisos): exige 2FA já confirmado na sessão. */
export async function exigirSessao2fa(userId: string) {
  if (!(await estaVerificado(userId))) {
    throw new Error("Abra a aba e confirme o autenticador (2FA) para continuar.");
  }
}

/**
 * Escopo de documentos: admin vê tudo (null);
 * operador puro só o próprio código (ex.: Esther → só os que ela criou).
 */
export async function codigoEscopoOperador(
  papeis: string[],
  claims: unknown,
): Promise<string | null> {
  if (papeis.includes("admin")) return null;
  const email = String((claims as { email?: string } | null)?.email ?? "")
    .trim()
    .toLowerCase();
  if (!email) throw new Error("E-mail não identificado na sessão.");
  const admin = await clienteAdmin();
  const { data } = await admin
    .from("operadores")
    .select("codigo")
    .eq("email", email)
    .maybeSingle();
  const codigo = String((data as { codigo?: string } | null)?.codigo ?? "")
    .trim()
    .toLowerCase();
  if (!codigo) throw new Error("Seu usuário não está vinculado a um operador.");
  return codigo;
}

/** Impede operador de editar/validar/prévia de documento de outro. */
export async function garantirAtestadoDoEscopo(atestadoId: string, codigoOperador: string | null) {
  if (!codigoOperador) return;
  const admin = await clienteAdmin();
  const { data } = await admin
    .from("atestados")
    .select("id,operador_codigo")
    .eq("id", atestadoId)
    .maybeSingle();
  if (!data) throw new Error("Documento não encontrado.");
  const dono = String((data as { operador_codigo?: string | null }).operador_codigo ?? "")
    .trim()
    .toLowerCase();
  if (dono !== codigoOperador) {
    throw new Error("Este documento pertence a outro operador.");
  }
}
