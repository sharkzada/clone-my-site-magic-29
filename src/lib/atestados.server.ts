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
  "aclrx777@gmail.com": ["aclrx77"],
};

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
  // Variações de digitação / contas auxiliares.
  if (local.includes("anaclara") || local.includes("aclrx")) return true;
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
  const limpo = bruto.trim();
  if (!limpo) return;
  const lower = limpo.toLowerCase();
  if (visto.has(lower)) return;
  visto.add(lower);
  destino.push(lower);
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

/** WhatsApp do negócio (Sonho/Ana) — operadores com este número entram no mesmo pool. */
const WHATSAPP_POOL_SONHO_ANA = "21979240665";

/**
 * Regrava docs/chats dos códigos da Ana no código dono (sonho) —
 * assim a fila fica uma só, sem depender de `.in` com códigos esquecidos.
 */
export async function unificarFilaPoolCompartilhado(codigos: string[]) {
  const lista = codigosEscopoParaFiltro(codigos);
  if (!lista.length) return;
  const dono = lista[0]!;
  const outros = lista.slice(1);
  const admin = await clienteAdmin();
  const jobs: Promise<unknown>[] = [];
  if (outros.length) {
    jobs.push(
      admin.from("atestados").update({ operador_codigo: dono } as never).in("operador_codigo", outros),
      admin.from("conversas").update({ operador_codigo: dono } as never).in("operador_codigo", outros),
      admin
        .from("encaminhamentos")
        .update({ operador_codigo: dono } as never)
        .in("operador_codigo", outros),
    );
  }
  await Promise.all(jobs);
}

/** user_ids Auth dos e-mails do pool (Ana / Sonho). */
async function userIdsDoPool(
  admin: Awaited<ReturnType<typeof clienteAdmin>>,
  emails: string[],
): Promise<string[]> {
  const alvo = new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  if (!alvo.size) return [];
  const ids: string[] = [];
  try {
    for (let page = 1; page <= 5; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      const users = data?.users ?? [];
      for (const u of users) {
        const em = String(u.email ?? "")
          .trim()
          .toLowerCase();
        if (alvo.has(em) || emailNoPoolSonhoAna(em)) ids.push(u.id);
      }
      if (users.length < 200) break;
    }
  } catch {
    /* Auth Admin indisponível */
  }
  return [...new Set(ids)];
}

/**
 * Todos os códigos de operador vinculados ao e-mail do usuário logado
 * (e aos e-mails / WhatsApp do mesmo pool compartilhado).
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
  const noPoolCompartilhado = emails.some((m) => emailNoPoolSonhoAna(m));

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

  // 2) Códigos legados fixos (aclrx77).
  for (const mail of emails) {
    for (const extra of CODIGOS_EXTRA_POR_POOL[mail] ?? []) {
      adicionarCodigo(codigos, visto, extra);
    }
  }
  if (noPoolCompartilhado) {
    for (const extra of CODIGOS_EXTRA_POR_POOL["aclrx777@gmail.com"] ?? []) {
      adicionarCodigo(codigos, visto, extra);
    }
    // WhatsApp oficial do negócio (mesmo número do site).
    whatsapps.add(WHATSAPP_POOL_SONHO_ANA);
  }

  // 3) Mesmo WhatsApp nos operadores (cadastro manual sem e-mail).
  if (whatsapps.size) {
    const { data: todos } = await admin.from("operadores").select("codigo,whatsapp");
    for (const r of (todos ?? []) as { codigo?: string | null; whatsapp?: string | null }[]) {
      const w = normalizarWhatsapp(r.whatsapp);
      if (!w || !whatsapps.has(w)) continue;
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
    }
  }

  // 4) Pool Ana↔Sonho: qualquer operador da Ana / ACLRX / e-mail parecido.
  if (noPoolCompartilhado) {
    const { data: anaOps } = await admin
      .from("operadores")
      .select("codigo,email,nome,whatsapp")
      .or(
        [
          "nome.ilike.%ana clara%",
          "nome.ilike.%anaclara%",
          "nome.ilike.ACLRX%",
          "nome.ilike.%aclrx%",
          "codigo.ilike.aclrx%",
          "email.ilike.%aclrx%",
          "email.ilike.%anaclara%",
          "email.ilike.aclrx777@gmail.com",
          `whatsapp.ilike.%${WHATSAPP_POOL_SONHO_ANA}%`,
          "whatsapp.ilike.%21979240665%",
          "whatsapp.ilike.%5521979240665%",
        ].join(","),
      );
    for (const r of (anaOps ?? []) as {
      codigo?: string | null;
      whatsapp?: string | null;
    }[]) {
      adicionarCodigo(codigos, visto, String(r.codigo ?? ""));
      const w = normalizarWhatsapp(r.whatsapp);
      if (w.length >= 10) whatsapps.add(w);
    }

    // 5) Docs que a Ana (ou o Sonho) validou / criou — cobre código aleatório antigo (ex. Juliana).
    const userIds = await userIdsDoPool(admin, emails);
    if (userIds.length) {
      const { data: usados } = await admin
        .from("atestados")
        .select("operador_codigo")
        .in("validado_por", userIds)
        .not("operador_codigo", "is", null)
        .limit(1000);
      for (const r of (usados ?? []) as { operador_codigo?: string | null }[]) {
        adicionarCodigo(codigos, visto, String(r.operador_codigo ?? ""));
      }
      // Regrava esses docs para o código dono (fila única).
      const donoCodigo = codigos[0];
      if (donoCodigo && !donoCodigo.startsWith("__")) {
        await admin
          .from("atestados")
          .update({ operador_codigo: donoCodigo } as never)
          .in("validado_por", userIds)
          .neq("operador_codigo", donoCodigo);
        // Pendentes criados pela Ana sem validar: extras personalizado + sem código do dono.
        // Puxa também pelo paciente recente se o código ainda for “órfão”.
        await admin
          .from("atestados")
          .update({ operador_codigo: donoCodigo } as never)
          .is("operador_codigo", null)
          .in("validado_por", userIds);
      }
    }

    // 6) Garante e-mail da Ana no cadastro de operador.
    await admin
      .from("operadores")
      .update({ email: "aclrx777@gmail.com" } as never)
      .or(
        "and(email.is.null,nome.ilike.%ana clara%),and(email.is.null,nome.ilike.%anaclara%),and(email.is.null,codigo.ilike.aclrx%)",
      );
  }

  if (!codigos.length) return ["__sem_operador__"];

  // Unifica fila: todos os códigos do pool → código do Sonho.
  if (noPoolCompartilhado) {
    try {
      await unificarFilaPoolCompartilhado(codigos);
      const donoCodigo = codigos[0];
      if (donoCodigo && !donoCodigo.startsWith("__")) {
        // Pedidos sem responsável (site / prévia) ficam na fila do Sonho+Ana.
        await admin
          .from("atestados")
          .update({ operador_codigo: donoCodigo } as never)
          .is("operador_codigo", null);
        // Doc da Juliana (e similares) feitos pela Ana com código fora do pool.
        await admin
          .from("atestados")
          .update({ operador_codigo: donoCodigo } as never)
          .or(
            [
              "codigo.eq.CFMP-AT-3HNY24T7",
              "codigo.ilike.CFMP-AT-3HNY24T7",
              "cpf.eq.07290727118",
              "cpf.eq.072.907.271-18",
              "paciente_nome.ilike.%Juliana Elisabeth da Silva Soares%",
            ].join(","),
          );
      }
    } catch {
      /* não bloqueia a listagem se a unificação falhar */
    }
  }

  return codigos;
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
