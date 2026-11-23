/**
 * Marca visitante recorrente neste aparelho (cookie/localStorage).
 * Não usa MAC/IP — o navegador não expõe isso; LGPD: só sinal local de “já esteve aqui”.
 */

const CHAVE = "validdoc_visitante_v2";
const CHAVE_PEDIDO = "validdoc_ja_pediu_v1";
const CHAVE_BANNER = "validdoc_banner_conta_v1";

type Registro = {
  visitas: number;
  primeiraEm: string;
  ultimaEm: string;
};

function ler(): Registro | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    return JSON.parse(bruto) as Registro;
  } catch {
    return null;
  }
}

function gravar(r: Registro) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(r));
  } catch {
    /* ignore */
  }
}

/** Conta uma visita (no máximo 1 por aba/sessão). */
export function registrarVisitaSolicitar() {
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem("validdoc_visita_sessao") === "1") return;
    sessionStorage.setItem("validdoc_visita_sessao", "1");
  } catch {
    /* ignore */
  }
  const agora = new Date().toISOString();
  const atual = ler();
  if (!atual) {
    gravar({ visitas: 1, primeiraEm: agora, ultimaEm: agora });
    return;
  }
  gravar({
    ...atual,
    visitas: (atual.visitas || 1) + 1,
    ultimaEm: agora,
  });
}

/** Marca que já gerou pedido neste aparelho (após enviar ficha / Pix). */
export function marcarPedidoNesteAparelho() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHAVE_PEDIDO, "1");
  } catch {
    /* ignore */
  }
}

export function jaPediuNesteAparelho() {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(CHAVE_PEDIDO) === "1";
  } catch {
    return false;
  }
}

export function contagemVisitas() {
  return ler()?.visitas ?? 0;
}

/**
 * 2ª vez (ou mais) neste aparelho / já pediu antes → incentivar conta + cupons.
 * Cookie de consentimento reforça o sinal, mas não é obrigatório.
 */
export function deveIncentivarCriarConta() {
  if (typeof window === "undefined") return false;
  if (jaPediuNesteAparelho()) return true;
  return contagemVisitas() >= 2;
}

export function bannerContaJaDispensado() {
  try {
    return localStorage.getItem(CHAVE_BANNER) === "1";
  } catch {
    return false;
  }
}

export function dispensarBannerConta() {
  try {
    localStorage.setItem(CHAVE_BANNER, "1");
  } catch {
    /* ignore */
  }
}
