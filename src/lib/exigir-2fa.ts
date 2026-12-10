import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailIsento2fa } from "./2fa-isencao";
import { pedirCodigo2fa } from "./pedir-2fa";

const CABECALHO = "x-validdoc-2fa";

/**
 * Exige o código do autenticador a cada ação administrativa:
 * no navegador abre a janelinha pedindo o código; no servidor confere o código.
 * Ana Clara (e-mail isento) passa sem pedir código.
 */
export const exigir2fa = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .client(async ({ next }) => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    if (emailIsento2fa(data.session?.user?.email)) {
      return next({ headers: { [CABECALHO]: "isento" } });
    }
    const codigo = await pedirCodigo2fa();
    return next({ headers: { [CABECALHO]: codigo } });
  })
  .server(async ({ next, context }) => {
    const emailJwt = String((context.claims as { email?: string } | null)?.email ?? "");
    if (emailIsento2fa(emailJwt)) return next();
    if (!emailJwt) {
      const { clienteAdmin } = await import("./atestados.server");
      const admin = await clienteAdmin();
      const { data: authUser } = await admin.auth.admin.getUserById(context.userId);
      if (emailIsento2fa(authUser.user?.email)) return next();
    }
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const codigo = getRequestHeader(CABECALHO) ?? "";
    if (codigo === "isento") {
      throw new Error("Conta não isenta de 2FA.");
    }
    if (!/^\d{6}$/.test(codigo.replace(/\D/g, ""))) {
      throw new Error("Informe o código de 6 dígitos do autenticador.");
    }
    const { conferirCodigo } = await import("./totp.server");
    await conferirCodigo(context.userId, codigo, true);
    return next();
  });
