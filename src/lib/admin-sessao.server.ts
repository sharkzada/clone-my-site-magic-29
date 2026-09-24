import { useSession } from "@tanstack/react-start/server";

type Sessao2fa = { userId?: string; verificadoEm?: number };

const MAX_IDADE = 60 * 60 * 8; // 8 horas

function config() {
  const password = process.env["ADMIN_SESSION_SECRET"];
  if (!password) throw new Error("ADMIN_SESSION_SECRET não configurado");
  return {
    password,
    name: "validdoc-admin-2fa",
    maxAge: MAX_IDADE,
    cookie: { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" },
  };
}

export async function marcarVerificado(userId: string) {
  const sessao = await useSession<Sessao2fa>(config());
  await sessao.update({ userId, verificadoEm: Date.now() });
}

export async function limparVerificacao() {
  const sessao = await useSession<Sessao2fa>(config());
  await sessao.clear();
}

export async function estaVerificado(userId: string) {
  const sessao = await useSession<Sessao2fa>(config());
  const { userId: dono, verificadoEm } = sessao.data;
  if (!dono || dono !== userId || !verificadoEm) return false;
  return Date.now() - verificadoEm < MAX_IDADE * 1000;
}
