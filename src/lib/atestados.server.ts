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
  if (!(await estaVerificado(userId))) {
    throw new Error("Verificação em duas etapas necessária.");
  }
  return papeis;
}

export async function exigirAdmin(supabase: SupabaseClient, userId: string) {
  const papeis = await exigirEquipe(supabase, userId);
  if (!papeis.includes("admin")) throw new Error("Somente administradores podem fazer isso.");
  return papeis;
}
