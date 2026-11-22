import { supabase } from "@/integrations/supabase/client";
import { garantirCliente } from "./clientes.functions";

const CHAVE_REF = "validdoc_ref";
/** 10 anos — a primeira indicação fica “grudada” no navegador. */
const REF_MAX_AGE = 60 * 60 * 24 * 365 * 10;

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

/** Garante a conta de paciente do usuário logado (usa o código de indicação salvo). */
export async function prepararContaCliente(): Promise<{ ok: boolean; criado: boolean }> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { ok: false, criado: false };
  try {
    // Sempre tenta a ref já travada no cookie (primeira indicação).
    capturarRef();
    const r = await garantirCliente({ data: { ref: lerRef() } });
    return { ok: Boolean(r?.ok), criado: Boolean((r as { criado?: boolean } | null)?.criado) };
  } catch {
    return { ok: true, criado: false };
  }
}

export function linkIndicacao(codigo: string) {
  // Tela de convite dedicada: quem abre o link cai direto nela, sem passar pela home.
  return `${window.location.origin}/convite?ref=${codigo}`;
}
