/**
 * Fluxo convidado → conta: pedido salvo por CPF/telefone;
 * ao criar conta, vincula pedidos órfãos e pede senha no cadastro.
 */

const CHAVE_CLAIM = "validdoc_claim_pedido_v1";

export type ClaimPedidoConvidado = {
  codigo: string;
  cpf: string;
  telefone: string;
  nome: string;
};

export function gravarClaimPedidoConvidado(dados: ClaimPedidoConvidado) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      CHAVE_CLAIM,
      JSON.stringify({
        codigo: String(dados.codigo ?? "").trim().slice(0, 40),
        cpf: String(dados.cpf ?? "").trim().slice(0, 20),
        telefone: String(dados.telefone ?? "").trim().slice(0, 30),
        nome: String(dados.nome ?? "").trim().slice(0, 120),
      }),
    );
  } catch {
    /* ignore */
  }
}

export function lerClaimPedidoConvidado(): ClaimPedidoConvidado | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHAVE_CLAIM);
    if (!raw) return null;
    const j = JSON.parse(raw) as Record<string, unknown>;
    const codigo = String(j.codigo ?? "").trim();
    const cpf = String(j.cpf ?? "").trim();
    if (!codigo && !cpf) return null;
    return {
      codigo,
      cpf,
      telefone: String(j.telefone ?? "").trim(),
      nome: String(j.nome ?? "").trim(),
    };
  } catch {
    return null;
  }
}

export function limparClaimPedidoConvidado() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(CHAVE_CLAIM);
  } catch {
    /* ignore */
  }
}

/** E-mail técnico a partir do telefone (conta liberada após Pix sem e-mail no formulário). */
export function emailTecnicoPorTelefone(telefone: string): string | null {
  const digitos = String(telefone ?? "").replace(/\D/g, "");
  if (digitos.length < 10) return null;
  const local = digitos.length >= 11 ? digitos.slice(-11) : digitos.slice(-10);
  return `t${local}@cliente.validqrcode.online`;
}
