import { supabase } from "@/integrations/supabase/client";
import { garantirCliente } from "./clientes.functions";

const CHAVE_REF = "validdoc_ref";
/** 10 anos — a primeira indicação fica “grudada” no navegador. */
const REF_MAX_AGE = 60 * 60 * 24 * 365 * 10;

const CHAVE_CUPOM = "validdoc_cupom";
const CHAVE_CUPOM_SESSAO = "validdoc_cupom_sessao";
const CHAVE_CUPOM_GANHO = "validdoc_cupom_ganho";
const CUPOM_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias — campanha de marketing

export type CupomGanho = { codigo: string; percentual: number; titulo: string };

function cupomValido(v: string | null | undefined): string | null {
  const c = String(v ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
  return c.length >= 2 ? c : null;
}

function refValido(v: string | null | undefined): string | null {
  const r = String(v ?? "")
    .trim()
    .toUpperCase();
  return /^[A-Z0-9]{4,12}$/.test(r) ? r : null;
}

function gravarRef(ref: string) {
  try {
    localStorage.setItem(CHAVE_REF, ref);
  } catch {
    /* ignore */
  }
  try {
    const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CHAVE_REF}=${ref}; Max-Age=${REF_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

export function lerRef(): string | null {
  try {
    const ls = refValido(localStorage.getItem(CHAVE_REF));
    if (ls) return ls;
  } catch {
    /* ignore */
  }
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${CHAVE_REF}=([A-Za-z0-9]{4,12})`, "i"));
    if (m?.[1]) {
      const c = refValido(m[1]);
      if (c) {
        // Reespeta o cookie: sincroniza no localStorage sem trocar o valor.
        try {
          localStorage.setItem(CHAVE_REF, c);
        } catch {
          /* ignore */
        }
        return c;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

const CHAVE_REF_SESSAO = "validdoc_ref_sessao";

function gravarRefSessao(ref: string) {
  try {
    sessionStorage.setItem(CHAVE_REF_SESSAO, ref);
  } catch {
    /* ignore */
  }
}

function lerRefSessao(): string | null {
  try {
    return refValido(sessionStorage.getItem(CHAVE_REF_SESSAO));
  } catch {
    return null;
  }
}

/**
 * Captura ?ref= da URL.
 * Regra: só a PRIMEIRA indicação conta. Se Marcelo indicou o Carlos,
 * um link depois da Ana NÃO sobrescreve o cookie nem o vínculo.
 */
export function capturarRef(): { ref: string | null; primeiraVez: boolean } {
  if (typeof window === "undefined") return { ref: null, primeiraVez: false };

  const jaSalvo = lerRef();
  const daUrl = refValido(new URLSearchParams(window.location.search).get("ref"));
  const daSessao = lerRefSessao();

  if (jaSalvo) {
    // Já tem indicador — ignora qualquer ref nova na URL.
    gravarRefSessao(jaSalvo);
    return { ref: jaSalvo, primeiraVez: false };
  }

  if (daUrl) {
    gravarRef(daUrl);
    gravarRefSessao(daUrl);
    return { ref: daUrl, primeiraVez: true };
  }

  // Volta do Google OAuth: URL perde ?ref=, mas a sessão ainda tem.
  if (daSessao) {
    gravarRef(daSessao);
    return { ref: daSessao, primeiraVez: true };
  }

  return { ref: null, primeiraVez: false };
}

const CHAVE_ONBOARDING = "validdoc_onboarding_v1";

export function onboardingJaFeito() {
  try {
    return localStorage.getItem(CHAVE_ONBOARDING) === "1";
  } catch {
    return false;
  }
}

export function marcarOnboardingFeito() {
  try {
    localStorage.setItem(CHAVE_ONBOARDING, "1");
  } catch {
    /* ignore */
  }
}

function gravarCupom(codigo: string) {
  try {
    localStorage.setItem(CHAVE_CUPOM, codigo);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CHAVE_CUPOM}=${codigo}; Max-Age=${CUPOM_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.setItem(CHAVE_CUPOM_SESSAO, codigo);
  } catch {
    /* ignore */
  }
}

export function lerCupom(): string | null {
  try {
    const ls = cupomValido(localStorage.getItem(CHAVE_CUPOM));
    if (ls) return ls;
  } catch {
    /* ignore */
  }
  try {
    const m = document.cookie.match(
      new RegExp(`(?:^|; )${CHAVE_CUPOM}=([A-Za-z0-9_-]{2,24})`, "i"),
    );
    if (m?.[1]) {
      const c = cupomValido(m[1]);
      if (c) {
        try {
          localStorage.setItem(CHAVE_CUPOM, c);
        } catch {
          /* ignore */
        }
        return c;
      }
    }
  } catch {
    /* ignore */
  }
  try {
    return cupomValido(sessionStorage.getItem(CHAVE_CUPOM_SESSAO));
  } catch {
    return null;
  }
}

export function limparCupom() {
  try {
    localStorage.removeItem(CHAVE_CUPOM);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(CHAVE_CUPOM_SESSAO);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CHAVE_CUPOM}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

/**
 * Captura ?cupom= da URL (campanha WhatsApp / marketing).
 * Pode sobrescrever — a campanha atual ganha (diferente da indicação).
 */
export function capturarCupom(): string | null {
  if (typeof window === "undefined") return null;
  const daUrl = cupomValido(new URLSearchParams(window.location.search).get("cupom"));
  if (daUrl) {
    gravarCupom(daUrl);
    return daUrl;
  }
  return lerCupom();
}

export function gravarCupomGanho(c: CupomGanho) {
  try {
    sessionStorage.setItem(CHAVE_CUPOM_GANHO, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

export function lerCupomGanho(): CupomGanho | null {
  try {
    const raw = sessionStorage.getItem(CHAVE_CUPOM_GANHO);
    if (!raw) return null;
    const j = JSON.parse(raw) as CupomGanho;
    if (!j?.codigo || !j?.percentual) return null;
    return j;
  } catch {
    return null;
  }
}

export function limparCupomGanho() {
  try {
    sessionStorage.removeItem(CHAVE_CUPOM_GANHO);
  } catch {
    /* ignore */
  }
}

/** Link da campanha: landing → cadastro → cupom automático + confete. */
export function linkCampanhaCupom(codigo: string) {
  const c = cupomValido(codigo) ?? codigo.trim().toUpperCase();
  return `${window.location.origin}/promo?cupom=${encodeURIComponent(c)}`;
}

/** Garante a conta de paciente do usuário logado (usa o código de indicação salvo). */
export async function prepararContaCliente(): Promise<{
  ok: boolean;
  criado: boolean;
  cupom: CupomGanho | null;
}> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { ok: false, criado: false, cupom: null };
  try {
    // Sempre tenta a ref já travada no cookie (primeira indicação).
    capturarRef();
    capturarCupom();
    const r = await garantirCliente({ data: { ref: lerRef() } });
    const criado = Boolean((r as { criado?: boolean } | null)?.criado);
    // Pedido feito como convidado: vincula pelo CPF/código salvos na sessão.
    try {
      const { lerClaimPedidoConvidado, limparClaimPedidoConvidado } = await import(
        "./cliente-convidado"
      );
      const claim = lerClaimPedidoConvidado();
      if (claim?.cpf || claim?.codigo) {
        const { reivindicarPedidosConvidado } = await import("./liberar-conta-atestado.functions");
        await reivindicarPedidosConvidado({
          data: { cpf: claim.cpf, codigo: claim.codigo, telefone: claim.telefone },
        });
        limparClaimPedidoConvidado();
      }
    } catch {
      /* não bloqueia login */
    }
    let cupom: CupomGanho | null = null;
    const codigoCupom = lerCupom();
    if (codigoCupom) {
      try {
        const { resgatarCupom } = await import("./cupons.functions");
        const res = await resgatarCupom({ data: { codigo: codigoCupom } });
        cupom = {
          codigo: res.codigo,
          percentual: res.percentual,
          titulo: res.titulo || `${res.percentual}% OFF`,
        };
        gravarCupomGanho(cupom);
        limparCupom();
      } catch (e) {
        const msg = (e as Error).message || "";
        // Já tinha resgatado — limpa o pending pra não insistir.
        if (/já resgatou|não encontrado|desativ|expir|esgotad/i.test(msg)) {
          limparCupom();
        }
      }
    }
    return { ok: Boolean(r?.ok), criado, cupom };
  } catch {
    return { ok: true, criado: false, cupom: null };
  }
}

export function linkIndicacao(codigo: string) {
  // Tela de convite dedicada: quem abre o link cai direto nela, sem passar pela home.
  return `${window.location.origin}/convite?ref=${codigo}`;
}
