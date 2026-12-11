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
  // 2FA já é exigido na porta de entrada do /pipa.
  // Fluxo médico (editar/validar/chat) não re-pede o autenticador a cada ação.
  return papeis;
}

export async function exigirAdmin(supabase: SupabaseClient, userId: string) {
  const papeis = await exigirEquipe(supabase, userId);
  if (!papeis.includes("admin")) throw new Error("Somente administradores podem fazer isso.");
  return papeis;
}

/** Só para abas sensíveis (Integrações / Avisos): exige 2FA já confirmado na sessão. */
export async function exigirSessao2fa(userId: string) {
  const admin = await clienteAdmin();
  const { data: authUser } = await admin.auth.admin.getUserById(userId);
  const { emailIsento2fa } = await import("./2fa-isencao");
  if (emailIsento2fa(authUser.user?.email)) return;
  if (!(await estaVerificado(userId))) {
    throw new Error("Abra a aba e confirme o autenticador (2FA) para continuar.");
  }
}

/**
 * Contas que usam o mesmo WhatsApp → veem os mesmos clientes/documentos.
 * Ana Clara e sonhodecriançafeliz compartilham a fila.
 */
const ESCOPOS_WHATSAPP_COMPARTILHADOS: readonly (readonly string[])[] = [
  ["sonhodecriancafelizzz@gmail.com", "aclrx777@gmail.com"],
];

/** E-mails do mesmo pool de WhatsApp (inclui o próprio). */
export function emailsEscopoWhatsapp(email: string): string[] {
  const e = email.trim().toLowerCase();
  if (!e) return [];
  for (const grupo of ESCOPOS_WHATSAPP_COMPARTILHADOS) {
    if (grupo.some((x) => x === e)) return [...grupo];
  }
  return [e];
}

/**
 * Todos os códigos de operador vinculados ao e-mail do usuário logado
 * (e aos e-mails do mesmo WhatsApp compartilhado).
 * Se houver mais de um registro em `operadores` com o mesmo e-mail, retorna
 * todos os códigos para nenhum documento sumir do histórico.
 */
export async function codigosEscopoOperador(
  _papeis: string[],
  claims: unknown,
  userId?: string,
): Promise<string[]> {
  let email = String((claims as { email?: string } | null)?.email ?? "")
    .trim()
    .toLowerCase();
  const admin = await clienteAdmin();
  // OAuth às vezes omite e-mail no JWT — mesma fallback do statusAdmin.
  if (!email && userId) {
    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    email = String(authUser.user?.email ?? "")
      .trim()
      .toLowerCase();
  }
  if (!email) return ["__sem_email__"];
  const emails = emailsEscopoWhatsapp(email);
  // Preferência: códigos da conta “dona” do WPP (1º e-mail do grupo) primeiro.
  const dono = emails[0] ?? email;
  const codigos: string[] = [];
  const visto = new Set<string>();
  for (const mail of [dono, ...emails.filter((x) => x !== dono)]) {
    const { data } = await admin
      .from("operadores")
      .select("codigo")
      .ilike("email", mail)
      .order("created_at", { ascending: true });
    for (const r of (data ?? []) as { codigo?: string | null }[]) {
      const bruto = String(r.codigo ?? "").trim();
      if (!bruto) continue;
      const lower = bruto.toLowerCase();
      for (const c of lower === bruto ? [lower] : [lower, bruto]) {
        if (visto.has(c)) continue;
        visto.add(c);
        codigos.push(c);
      }
    }
  }
  if (!codigos.length) return ["__sem_operador__"];
  return codigos;
}

/**
 * Código principal para gravar em documentos novos.
 * No pool compartilhado, usa o código da conta dona (sonhodecriança) para
 * Ana Clara e ela verem a mesma fila.
 * Nunca lança: sem vínculo devolve sentinela que não casa com nenhum doc.
 */
export async function codigoEscopoOperador(
  papeis: string[],
  claims: unknown,
  userId?: string,
): Promise<string> {
  const codigos = await codigosEscopoOperador(papeis, claims, userId);
  return codigos[0] ?? "__sem_operador__";
}

/** Impede a equipe de editar/validar/prévia de documento de outra conta. */
export async function garantirAtestadoDoEscopo(
  atestadoId: string,
  codigoOperador: string | string[] | null,
) {
  if (!codigoOperador) return;
  const permitidos = (Array.isArray(codigoOperador) ? codigoOperador : [codigoOperador])
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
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
  if (!permitidos.includes(dono)) {
    throw new Error("Este documento pertence a outro operador.");
  }
}
