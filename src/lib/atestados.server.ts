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

/** Códigos legados que entram no pool mesmo se o e-mail do operador estiver vazio/errado. */
const CODIGOS_EXTRA_POR_POOL: Record<string, readonly string[]> = {
  "sonhodecriancafelizzz@gmail.com": ["aclrx77"],
};

function normalizarWhatsapp(v: string | null | undefined) {
  const d = String(v ?? "").replace(/\D/g, "");
  // Compara pelos 10–11 finais (DDD+número), ignora 55.
  if (d.length >= 12 && d.startsWith("55")) return d.slice(-11);
  if (d.length >= 10) return d.slice(-11);
  return d;
}

/** E-mails do mesmo pool de WhatsApp (inclui o próprio). */
export function emailsEscopoWhatsapp(email: string): string[] {
  const e = email.trim().toLowerCase();
  if (!e) return [];
  for (const grupo of ESCOPOS_WHATSAPP_COMPARTILHADOS) {
    if (grupo.some((x) => x === e)) return [...grupo];
  }
  // Ana Clara com outro Gmail (ex. anaclara…@gmail.com).
  const local = e.split("@")[0] ?? "";
  if (local.includes("anaclara")) {
    const base = [...ESCOPOS_WHATSAPP_COMPARTILHADOS[0]!];
    if (!base.includes(e)) base.push(e);
    return base;
  }
  return [e];
}

function adicionarCodigo(destino: string[], visto: Set<string>, bruto: string) {
  const limpo = bruto.trim();
  if (!limpo) return;
  const lower = limpo.toLowerCase();
  for (const c of lower === limpo ? [lower] : [lower, limpo]) {
    if (visto.has(c)) continue;
    visto.add(c);
    destino.push(c);
  }
}

/** Códigos do pool em minúsculas, sem sentinelas — para `.in("operador_codigo", …)`. */
export function codigosEscopoParaFiltro(escopos: string[]): string[] {
  return [
    ...new Set(
      escopos
        .map((c) => c.trim().toLowerCase())
        .filter((c) => c && !c.startsWith("__")),
    ),
  ];
}

/**
 * Filtro PostgREST (`.or(...)`) quando precisa combinar com `operador_codigo.is.null`
 * (ex. chat). Para listagens de atestado use `.in()` + `codigosEscopoParaFiltro`.
 */
export function filtroOrOperadorCodigo(escopos: string[]): string {
  const lista = codigosEscopoParaFiltro(escopos);
  if (!lista.length) return "operador_codigo.eq.__sem_operador__";
  return lista.map((c) => `operador_codigo.ilike.${c}`).join(",");
}

/**
 * Todos os códigos de operador vinculados ao e-mail do usuário logado
 * (e aos e-mails / WhatsApp do mesmo pool compartilhado).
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
  // Auth é a fonte de verdade (JWT às vezes omite/desatualiza o e-mail).
  if (userId) {
    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    const authEmail = String(authUser.user?.email ?? "")
      .trim()
      .toLowerCase();
    if (authEmail) email = authEmail;
  }
  if (!email) return ["__sem_email__"];

  const emails = emailsEscopoWhatsapp(email);
  const dono = emails[0] ?? email;
  const codigos: string[] = [];
  const visto = new Set<string>();
  const whatsapps = new Set<string>();

  // 1) Códigos por e-mail do pool (dona primeiro).
  for (const mail of [dono, ...emails.filter((x) => x !== dono)]) {
    const { data } = await admin
      .from("operadores")
      .select("codigo,whatsapp")
      .ilike("email", mail)
      .order("created_at", { ascending: true });
    for (const r of (data ?? []) as { codigo?: string | null; whatsapp?: string | null }[]) {
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
      const w = normalizarWhatsapp(r.whatsapp);
      if (w.length >= 10) whatsapps.add(w);
    }
  }

  // 2) Códigos legados fixos do pool (ex. aclrx77 da migration).
  for (const mail of emails) {
    for (const extra of CODIGOS_EXTRA_POR_POOL[mail] ?? []) {
      adicionarCodigo(codigos, visto, extra);
    }
  }

  // 3) Mesmo número de WhatsApp → inclui operadores sem e-mail (cadastro manual “Ana Clara”).
  if (whatsapps.size) {
    const { data: todos } = await admin.from("operadores").select("codigo,whatsapp,email");
    for (const r of (todos ?? []) as {
      codigo?: string | null;
      whatsapp?: string | null;
      email?: string | null;
    }[]) {
      const w = normalizarWhatsapp(r.whatsapp);
      if (!w || !whatsapps.has(w)) continue;
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
    }
  }

  // 4) Pool Ana↔Sonho: operadores cujo nome/código indica Ana Clara / ACLRX.
  const noPoolCompartilhado = emails.some((m) =>
    ESCOPOS_WHATSAPP_COMPARTILHADOS.some((g) => g.includes(m)),
  );
  if (noPoolCompartilhado) {
    const { data: anaOps } = await admin
      .from("operadores")
      .select("codigo")
      .or("nome.ilike.%ana clara%,nome.ilike.ACLRX%,codigo.ilike.aclrx%");
    for (const r of (anaOps ?? []) as { codigo?: string | null }[]) {
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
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
