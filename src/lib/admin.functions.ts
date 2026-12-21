import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailIsento2fa } from "./2fa-isencao";
import { clienteAdmin, papeisDoUsuario } from "./atestados.server";
import { estaVerificado, limparVerificacao, marcarVerificado } from "./admin-sessao.server";
import { conferirCodigo } from "./totp.server";

/** Contas Google liberadas no código (admin = operador + médico / painel completo). */
const ACESSOS_FIXOS: Record<string, "admin" | "operador"> = {
  "clxrxbferrer@gmail.com": "admin",
  "aclrx777@gmail.com": "admin",
  "clarabferrer21@gmail.com": "admin",
  "jhoniago05@gmail.com": "admin",
};

export const statusAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await clienteAdmin();

    // Bootstrap: o primeiro usuário cadastrado vira administrador.
    const { count } = await supabase
      .from("user_roles")
      .select("id", { count: "exact", head: true });
    if (!count) {
      await supabase
        .from("user_roles")
        .insert({ user_id: context.userId, role: "admin" } as never);
    }

    // Sempre via service_role: RLS/GRANT do cliente autenticado pode falhar após harden.
    let papeis = await papeisDoUsuario(supabase as never, context.userId);
    const claims = context.claims as
      | {
          email?: string;
          email_verified?: boolean;
          user_metadata?: { full_name?: string; name?: string; email_verified?: boolean };
        }
      | null;

    // OAuth às vezes não manda e-mail no JWT — busca no Auth Admin.
    const { data: authUser } = await supabase.auth.admin.getUserById(context.userId);
    const email =
      (authUser.user?.email ?? claims?.email ?? "").trim();
    const emailNorm = email.toLowerCase();

    async function garantirOperadorPerfil() {
      if (!emailNorm) return;
      const { data: op } = await supabase
        .from("operadores")
        .select("id")
        .ilike("email", emailNorm)
        .maybeSingle();
      if (op) return;
      const letras = "abcdefghjkmnpqrstuvwxyz23456789";
      let codigo = "";
      for (let i = 0; i < 7; i++) codigo += letras[Math.floor(Math.random() * letras.length)];
      const nome =
        claims?.user_metadata?.full_name ??
        claims?.user_metadata?.name ??
        authUser.user?.user_metadata?.full_name ??
        authUser.user?.user_metadata?.name ??
        emailNorm.split("@")[0] ??
        "Operador";
      const { error } = await supabase.from("operadores").insert({
        nome: String(nome).slice(0, 60),
        codigo,
        email: emailNorm,
        regiao: "RJ",
        ativo: true,
      } as never);
      if (error) {
        // Código duplicado raro: tenta de novo com outro código.
        let codigo2 = "";
        for (let i = 0; i < 7; i++) codigo2 += letras[Math.floor(Math.random() * letras.length)];
        await supabase.from("operadores").insert({
          nome: String(nome).slice(0, 60),
          codigo: codigo2,
          email: emailNorm,
          regiao: "RJ",
          ativo: true,
        } as never);
      }
    }

    async function gravarPapeis(desejados: readonly ("admin" | "operador")[]) {
      for (const role of desejados) {
        const { error } = await supabase
          .from("user_roles")
          .upsert({ user_id: context.userId, role } as never, { onConflict: "user_id,role" });
        if (error) {
          // Fallback se o conflito composto não existir no banco.
          await supabase.from("user_roles").insert({ user_id: context.userId, role } as never);
        }
      }
      papeis = [...new Set([...papeis, ...desejados])];
    }

    // Contas liberadas no código (ex.: clxrxbferrer) — admin + operador.
    const papelFixo = emailNorm ? ACESSOS_FIXOS[emailNorm] : undefined;
    if (papelFixo) {
      const desejados =
        papelFixo === "admin" ? (["admin", "operador"] as const) : (["operador"] as const);
      await gravarPapeis(desejados);
      await supabase
        .from("acessos_previos")
        .upsert({ email: emailNorm, papel: papelFixo } as never, { onConflict: "email" });
      await garantirOperadorPerfil();
      await supabase.from("acessos_pendentes").delete().eq("user_id", context.userId);
    }

    // Liberação prévia: e-mails autorizados pelo admin antes do primeiro login.
    if (!papeis.length && emailNorm) {
      const { data: previo } = await supabase
        .from("acessos_previos")
        .select("papel")
        .ilike("email", emailNorm)
        .maybeSingle();
      const papel = (previo as { papel?: string } | null)?.papel;
      if (papel === "admin" || papel === "operador") {
        const desejados =
          papel === "admin" ? (["admin", "operador"] as const) : (["operador"] as const);
        await gravarPapeis(desejados);
        await garantirOperadorPerfil();
        await supabase.from("acessos_pendentes").delete().eq("user_id", context.userId);
      }
    }

    if (!papeis.length && count) {
      // Registra o pedido para que um administrador libere o acesso pelo painel.
      await supabase.from("acessos_pendentes").upsert(
        {
          user_id: context.userId,
          email: email || emailNorm || "sem-email",
          nome:
            claims?.user_metadata?.full_name ??
            claims?.user_metadata?.name ??
            (authUser.user?.user_metadata?.full_name as string | undefined) ??
            (authUser.user?.user_metadata?.name as string | undefined) ??
            null,
        } as never,
        { onConflict: "user_id" },
      );
    } else if (papeis.length) {
      await garantirOperadorPerfil();
      await supabase.from("acessos_pendentes").delete().eq("user_id", context.userId);
    }

    // Ana Clara: entra no painel sem configurar/confirmar 2FA.
    if (emailIsento2fa(emailNorm)) {
      await marcarVerificado(context.userId);
      return {
        email: email || emailNorm,
        papeis: papeis.length ? papeis : count ? [] : ["admin"],
        totpConfigurado: true,
        verificado: true,
      };
    }

    const { data: totp } = await supabase
      .from("admin_totp")
      .select("confirmado")
      .eq("user_id", context.userId)
      .maybeSingle();

    return {
      email: email || emailNorm,
      papeis: papeis.length ? papeis : count ? [] : ["admin"],
      totpConfigurado: Boolean((totp as { confirmado?: boolean } | null)?.confirmado),
      verificado: await estaVerificado(context.userId),
    };
  });

export const iniciarTotp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const papeis = await papeisDoUsuario(context.supabase, context.userId);
    if (!papeis.length) throw new Error("Acesso restrito à equipe.");
    const { Secret, TOTP } = await import("otpauth");
    const supabase = await clienteAdmin();
    const { data: existente } = await supabase
      .from("admin_totp")
      .select("confirmado")
      .eq("user_id", context.userId)
      .maybeSingle();
    if ((existente as { confirmado?: boolean } | null)?.confirmado) {
      throw new Error("A verificação em duas etapas já está ativa.");
    }
    const secret = new Secret({ size: 20 });
    const email = (context.claims as { email?: string } | null)?.email ?? "admin";
    const totp = new TOTP({ issuer: "MedVitta Admin", label: email, secret });
    await supabase
      .from("admin_totp")
      .upsert({ user_id: context.userId, secret: secret.base32, confirmado: false } as never);
    return { uri: totp.toString(), segredo: secret.base32 };
  });

export const confirmarTotp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({ codigo: String(input.codigo ?? "") }))
  .handler(async ({ data, context }) => {
    const supabase = await conferirCodigo(context.userId, data.codigo, false);
    await supabase
      .from("admin_totp")
      .update({ confirmado: true } as never)
      .eq("user_id", context.userId);
    await marcarVerificado(context.userId);
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "admin.2fa_configurado",
      descricao: "Verificação em duas etapas ativada",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
    });
    return { ok: true };
  });

export const verificarTotp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({ codigo: String(input.codigo ?? "") }))
  .handler(async ({ data, context }) => {
    await conferirCodigo(context.userId, data.codigo, true);
    await marcarVerificado(context.userId);
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "admin.login",
      descricao: "Acesso ao painel confirmado com 2FA",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
    });
    return { ok: true };
  });

export const encerrarSessaoAdmin = createServerFn({ method: "POST" }).handler(async () => {
  await limparVerificacao();
  return { ok: true };
});

/** Confere um código do autenticador sem executar nenhuma ação (ex.: abrir a aba de saques). */
export const confirmarCodigoAcao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({ codigo: String(input.codigo ?? "") }))
  .handler(async ({ data, context }) => {
    await conferirCodigo(context.userId, data.codigo, true);
    return { ok: true };
  });
