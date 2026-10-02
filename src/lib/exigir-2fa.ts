import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pedirCodigo2fa } from "./pedir-2fa";

const CABECALHO = "x-validdoc-2fa";

/**
 * Exige o código do autenticador a cada ação administrativa:
 * no navegador abre a janelinha pedindo o código; no servidor confere o código.
 */
export const exigir2fa = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .client(async ({ next }) => {
    const codigo = await pedirCodigo2fa();
    return next({ headers: { [CABECALHO]: codigo } });
  })
  .server(async ({ next, context }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const codigo = getRequestHeader(CABECALHO) ?? "";
    if (!/^\d{6}$/.test(codigo.replace(/\D/g, ""))) {
      throw new Error("Informe o código de 6 dígitos do autenticador.");
    }
    const { conferirCodigo } = await import("./totp.server");
    await conferirCodigo(context.userId, codigo, true);
    return next();
  });
