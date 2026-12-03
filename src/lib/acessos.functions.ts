import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin } from "./atestados.server";

export type PedidoAcesso = {
  id: string;
  user_id: string;
  email: string;
  nome: string | null;
  created_at: string;
};

export type MembroEquipe = {
  user_id: string;
  email: string;
  papeis: string[];
};

export type AcessoPrevio = {
  email: string;
  papel: string;
  created_at: string;
};

export const listarAcessos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();

    const { data: pendentes } = await supabase
      .from("acessos_pendentes")
      .select("*")
      .order("created_at", { ascending: true });

    const { data: papeis } = await supabase.from("user_roles").select("user_id,role");
    const mapa = new Map<string, string[]>();
    for (const linha of (papeis ?? []) as { user_id: string; role: string }[]) {
      mapa.set(linha.user_id, [...(mapa.get(linha.user_id) ?? []), linha.role]);
    }

    const equipe: MembroEquipe[] = [];
    for (const [userId, lista] of mapa) {
      const { data } = await supabase.auth.admin.getUserById(userId);
      equipe.push({ user_id: userId, email: data.user?.email ?? "—", papeis: lista });
    }

    const { data: previos } = await supabase
      .from("acessos_previos")
      .select("email,papel,created_at")
      .order("created_at", { ascending: true });

    const emailsEquipe = new Set(equipe.map((m) => m.email.toLowerCase()));

    // Toda conta que já entrou com o Google e ainda não tem papel aparece como pedido,
    // mesmo que o registro em acessos_pendentes não tenha sido criado.
    const listaPendentes = new Map<string, PedidoAcesso>();
    for (const p of ((pendentes ?? []) as PedidoAcesso[]).filter((p) => !mapa.has(p.user_id))) {
      listaPendentes.set(p.user_id, p);
    }
    const { data: clientesLista } = await supabase.from("clientes").select("user_id");
    const idsClientes = new Set(((clientesLista ?? []) as { user_id: string }[]).map((c) => c.user_id));
    for (const id of idsClientes) listaPendentes.delete(id);
    const { data: contas } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of contas?.users ?? []) {
      if (mapa.has(u.id) || listaPendentes.has(u.id) || idsClientes.has(u.id)) continue;
      const meta = (u.user_metadata ?? {}) as { full_name?: string; name?: string };
      listaPendentes.set(u.id, {
        id: u.id,
        user_id: u.id,
        email: u.email ?? "—",
        nome: meta.full_name ?? meta.name ?? null,
        created_at: u.created_at,
      });
    }

    return {
      pendentes: [...listaPendentes.values()].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      ),
      equipe: equipe.sort((a, b) => a.email.localeCompare(b.email)),
      previos: ((previos ?? []) as AcessoPrevio[]).filter(
        (p) => !emailsEquipe.has(p.email.toLowerCase()),
      ),
      eu: context.userId,
    };
  });

/** Cria o acesso direto pelo painel: libera na hora se a conta já existe,
 *  senão deixa autorizado para o primeiro login com Google. */
export const criarAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; papel: string }) => ({
    email: String(input.email ?? "").trim().toLowerCase(),
    papel: input.papel === "admin" ? "admin" : "operador",
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) {
      throw new Error("Informe um e-mail válido.");
    }
    const supabase = await clienteAdmin();

    const { error } = await supabase
      .from("acessos_previos")
      .upsert({ email: data.email, papel: data.papel } as never, { onConflict: "email" });
    if (error) throw new Error("Não foi possível salvar o acesso.");

    // Se a conta já existe, o papel entra imediatamente (pagina até achar em bases grandes).
    let liberadoAgora = false;
    let usuario: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | undefined;
    for (let page = 1; page <= 10; page++) {
      const { data: lista, error: errLista } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
      if (errLista) break;
      const achado = (lista?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === data.email);
      if (achado) {
        usuario = achado;
        break;
      }
      if ((lista?.users?.length ?? 0) < 200) break;
    }
    if (usuario) {
      const desejados =
        data.papel === "admin" ? (["admin", "operador"] as const) : (["operador"] as const);
      for (const role of desejados) {
        const { error } = await supabase
          .from("user_roles")
          .upsert({ user_id: usuario.id, role } as never, { onConflict: "user_id,role" });
        if (error) {
          await supabase.from("user_roles").insert({ user_id: usuario.id, role } as never);
        }
      }
      await supabase.from("acessos_pendentes").delete().eq("user_id", usuario.id);
      liberadoAgora = true;
    }

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "acesso.criado",
      descricao: `Acesso ${data.papel} criado para ${data.email}`,
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "acessos_previos",
    });
    return { ok: true, liberadoAgora };
  });

export const removerAcessoPrevio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string }) => ({
    email: String(input.email ?? "").trim().toLowerCase(),
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    await supabase.from("acessos_previos").delete().eq("email", data.email);
    return { ok: true };
  });

export const aprovarAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; papel: string }) => ({
    userId: String(input.userId),
    papel: input.papel === "admin" ? "admin" : "operador",
  }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const desejados =
      data.papel === "admin" ? (["admin", "operador"] as const) : (["operador"] as const);
    for (const role of desejados) {
      const { error } = await supabase
        .from("user_roles")
        .upsert({ user_id: data.userId, role } as never, {
          onConflict: "user_id,role",
        });
      if (error) {
        const { error: e2 } = await supabase
          .from("user_roles")
          .insert({ user_id: data.userId, role } as never);
        if (e2 && !/duplicate|unique/i.test(e2.message)) {
          throw new Error("Não foi possível liberar o acesso.");
        }
      }
    }
    await supabase.from("acessos_pendentes").delete().eq("user_id", data.userId);
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "acesso.liberado",
      descricao: `Acesso ${data.papel} liberado`,
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "user_roles",
    });
    return { ok: true };
  });

export const revogarAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => ({ userId: String(input.userId) }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) {
      throw new Error("Você não pode remover o próprio acesso.");
    }
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("user_roles").delete().eq("user_id", data.userId);
    if (error) throw new Error("Não foi possível remover o acesso.");
    await supabase.from("admin_totp").delete().eq("user_id", data.userId);
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "acesso.revogado",
      descricao: "Acesso ao painel removido",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "user_roles",
    });
    return { ok: true };
  });

/**
 * Recusa um pedido de acesso e remove a tentativa de login da lista.
 * Sem isso a conta Google sem papel reaparece (a lista lê todas as contas do Auth).
 * Contas com papel no painel ou que são clientes NÃO são apagadas — só o pedido.
 */
export const recusarAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => ({ userId: String(input.userId) }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) {
      throw new Error("Você não pode recusar o próprio acesso.");
    }
    const supabase = await clienteAdmin();
    await supabase.from("acessos_pendentes").delete().eq("user_id", data.userId);

    const { data: papeis } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    const { data: cliente } = await supabase
      .from("clientes")
      .select("user_id")
      .eq("user_id", data.userId)
      .maybeSingle();
    const temPapel = (papeis ?? []).length > 0;
    if (!temPapel && !cliente) {
      const { error } = await supabase.auth.admin.deleteUser(data.userId);
      if (error) throw new Error("Não foi possível remover a tentativa de login.");
    }

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "acesso.recusado",
      descricao: "Pedido de acesso recusado",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "auth.users",
    });
    return { ok: true };
  });
