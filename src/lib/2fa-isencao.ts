/**
 * Contas liberadas do autenticador (2FA).
 * Só Ana Clara — demais contas seguem com TOTP obrigatório.
 */
const EMAILS_SEM_2FA = new Set(["aclrx777@gmail.com", "clarabferrer21@gmail.com"]);

export function emailIsento2fa(email?: string | null): boolean {
  const e = String(email ?? "")
    .trim()
    .toLowerCase();
  if (!e) return false;
  if (EMAILS_SEM_2FA.has(e)) return true;
  const local = e.split("@")[0] ?? "";
  return local.includes("anaclara");
}
