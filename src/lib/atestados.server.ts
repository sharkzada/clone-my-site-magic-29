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
  ["sonhodecriancafelizzz@gmail.com", "aclrx777@gmail.com", "clarabferrer21@gmail.com"],
];

/** Códigos legados do pool (migration Ana Clara). */
const CODIGOS_EXTRA_POR_POOL: Record<string, readonly string[]> = {
  "sonhodecriancafelizzz@gmail.com": ["aclrx77"],
  "aclrx777@gmail.com": ["aclrx77"],
  "clarabferrer21@gmail.com": ["aclrx77"],
};

const WHATSAPP_POOL_SONHO_ANA = "21979240665";

/** Cache curto — evita repetir Auth + operadores a cada aba/poll. */
const cacheEscopo = new Map<string, { em: number; codigos: string[] }>();
const CACHE_ESCOPO_MS = 45_000;

function normalizarWhatsapp(v: string | null | undefined) {
  const d = String(v ?? "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) return d.slice(-11);
  if (d.length >= 10) return d.slice(-11);
  return d;
}

function emailNoPoolSonhoAna(email: string): boolean {
  const e = email.trim().toLowerCase();
  if (!e) return false;
  if (ESCOPOS_WHATSAPP_COMPARTILHADOS[0]!.includes(e)) return true;
  const local = e.split("@")[0] ?? "";
  if (local.includes("anaclara") || local.includes("aclrx") || local.includes("clarabferrer")) return true;
  if (local.startsWith("sonhodecriancafeliz")) return true;
  return false;
}

/** E-mails do mesmo pool de WhatsApp (inclui o próprio). */
export function emailsEscopoWhatsapp(email: string): string[] {
  const e = email.trim().toLowerCase();
  if (!e) return [];
  for (const grupo of ESCOPOS_WHATSAPP_COMPARTILHADOS) {
    if (grupo.some((x) => x === e)) return [...grupo];
  }
  if (emailNoPoolSonhoAna(e)) {
    const base = [...ESCOPOS_WHATSAPP_COMPARTILHADOS[0]!];
    if (!base.includes(e)) base.push(e);
    return base;
  }
  return [e];
}

function adicionarCodigo(destino: string[], visto: Set<string>, bruto: string) {
  const limpo = bruto.trim().toLowerCase();
  if (!limpo || visto.has(limpo)) return;
  visto.add(limpo);
  destino.push(limpo);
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
 * Resolve códigos do escopo — só LEITURA, rápido.
 * Sem listUsers, sem UPDATE em massa (isso travava o painel).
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
  if (userId) {
    const cached = email ? cacheEscopo.get(email) : null;
    if (cached && Date.now() - cached.em < CACHE_ESCOPO_MS) return cached.codigos;

    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    const authEmail = String(authUser.user?.email ?? "")
      .trim()
      .toLowerCase();
    if (authEmail) email = authEmail;
  }
  if (!email) return ["__sem_email__"];

  const hit = cacheEscopo.get(email);
  if (hit && Date.now() - hit.em < CACHE_ESCOPO_MS) return hit.codigos;

  const emails = emailsEscopoWhatsapp(email);
  const dono = emails[0] ?? email;
  const noPool = emails.some((m) => emailNoPoolSonhoAna(m));
  const codigos: string[] = [];
  const visto = new Set<string>();

  // 1) Uma query: todos os operadores dos e-mails do pool.
  const orEmail = emails.map((m) => `email.ilike.${m}`).join(",");
  const [{ data: porEmail }, { data: anaOps }] = await Promise.all([
    admin.from("operadores").select("codigo,whatsapp,email").or(orEmail),
    noPool
      ? admin
          .from("operadores")
          .select("codigo,whatsapp")
          .or(
            [
              "nome.ilike.%ana clara%",
              "nome.ilike.%anaclara%",
              "nome.ilike.ACLRX%",
              "nome.ilike.%aclrx%",
              "codigo.ilike.aclrx%",
              "email.ilike.%aclrx%",
              "email.ilike.%anaclara%",
              `whatsapp.ilike.%${WHATSAPP_POOL_SONHO_ANA}%`,
            ].join(","),
          )
      : Promise.resolve({ data: [] as { codigo?: string | null; whatsapp?: string | null }[] }),
  ]);

  const whatsapps = new Set<string>();
  if (noPool) whatsapps.add(WHATSAPP_POOL_SONHO_ANA);

  // Dona primeiro.
  const linhas = [
    ...((porEmail ?? []) as { codigo?: string | null; whatsapp?: string | null; email?: string | null }[]),
  ].sort((a, b) => {
    const ae = String(a.email ?? "").toLowerCase() === dono ? 0 : 1;
    const be = String(b.email ?? "").toLowerCase() === dono ? 0 : 1;
    return ae - be;
  });

  for (const r of linhas) {
    adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
    const w = normalizarWhatsapp(r.whatsapp);
    if (w.length >= 10) whatsapps.add(w);
  }
  for (const r of (anaOps ?? []) as { codigo?: string | null; whatsapp?: string | null }[]) {
    adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
    const w = normalizarWhatsapp(r.whatsapp);
    if (w.length >= 10) whatsapps.add(w);
  }

  for (const mail of emails) {
    for (const extra of CODIGOS_EXTRA_POR_POOL[mail] ?? []) {
      adicionarCodigo(codigos, visto, extra);
    }
  }
  if (noPool) {
    for (const extra of CODIGOS_EXTRA_POR_POOL["aclrx777@gmail.com"] ?? []) {
      adicionarCodigo(codigos, visto, extra);
    }
  }

  // 2) Mesmo WhatsApp (1 query leve se houver números).
  if (whatsapps.size) {
    const { data: todos } = await admin.from("operadores").select("codigo,whatsapp");
    for (const r of (todos ?? []) as { codigo?: string | null; whatsapp?: string | null }[]) {
      const w = normalizarWhatsapp(r.whatsapp);
      if (!w || !whatsapps.has(w)) continue;
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
    }
  }

  const resultado = codigos.length ? codigos : ["__sem_operador__"];
  cacheEscopo.set(email, { em: Date.now(), codigos: resultado });
  return resultado;
}

/**
 * Código principal para gravar em documentos novos.
 * No pool compartilhado, usa o código da conta dona (sonhodecriança).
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
