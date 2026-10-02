import { clienteAdmin } from "./atestados.server";

/** Confere um código do autenticador (TOTP) do usuário. Lança erro se inválido. */
export async function conferirCodigo(userId: string, codigo: string, exigirConfirmado: boolean) {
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
  if (delta === null) throw new Error("Código do autenticador inválido. Tente novamente.");
  return supabase;
}
