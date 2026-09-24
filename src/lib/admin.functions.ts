import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, papeisDoUsuario } from "./atestados.server";
import { estaVerificado, limparVerificacao, marcarVerificado } from "./admin-sessao.server";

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

    let papeis = await papeisDoUsuario(context.supabase, context.userId);
    const claims = context.claims as
      | {
          email?: string;
          email_verified?: boolean;
          user_metadata?: { full_name?: string; name?: string; email_verified?: boolean };
        }
      | null;
    const email = claims?.email ?? "";

    // Liberação prévia: e-mails autorizados pelo admin antes do primeiro login.
    if (!papeis.length && email) {
      const { data: previo } = await supabase
        .from("acessos_previos")
        .select("papel")
        .eq("email", email.toLowerCase())
        .maybeSingle();
      const papel = (previo as { papel?: string } | null)?.papel;
      if (papel) {
        await supabase
          .from("user_roles")
          .upsert({ user_id: context.userId, role: papel } as never, {
            onConflict: "user_id,role",
          });
        papeis = [papel];
      }
    }

    if (!papeis.length && count) {
      // Registra o pedido para que um administrador libere o acesso pelo painel.
      await supabase.from("acessos_pendentes").upsert(
        {
          user_id: context.userId,
          email,
          nome: claims?.user_metadata?.full_name ?? claims?.user_metadata?.name ?? null,
        } as never,
        { onConflict: "user_id" },
      );
    } else if (papeis.length) {
      await supabase.from("acessos_pendentes").delete().eq("user_id", context.userId);
    }

    const { data: totp } = await supabase
      .from("admin_totp")
      .select("confirmado")
      .eq("user_id", context.userId)
      .maybeSingle();

    return {
      email,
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
    const totp = new TOTP({ issuer: "ValidDoc Admin", label: email, secret });
    await supabase
      .from("admin_totp")
      .upsert({ user_id: context.userId, secret: secret.base32, confirmado: false } as never);
    return { uri: totp.toString(), segredo: secret.base32 };
  });

async function conferirCodigo(userId: string, codigo: string, exigirConfirmado: boolean) {
  const { Secret, TOTP } = await import("otpauth");
  const supabase = await clienteAdmin();
  const { data } = await supabase
    .from("admin_totp")
    .select("secret,confirmado")
    .eq("user_id", userId)
    .maybeSingle();
  const linha = data as { secret: string; confirmado: boolean } | null;
  if (!linha) throw new Error("Verificação em duas etapas não configurada.");
  if (exigirConfirmado && !linha.confirmado) {
    throw new Error("Conclua a configuração do autenticador.");
  }
  const totp = new TOTP({ secret: Secret.fromBase32(linha.secret) });
  const delta = totp.validate({ token: codigo.replace(/\D/g, ""), window: 1 });
  if (delta === null) throw new Error("Código inválido. Tente novamente.");
  return supabase;
}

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
