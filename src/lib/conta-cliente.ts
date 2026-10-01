import { supabase } from "@/integrations/supabase/client";
import { garantirCliente } from "./clientes.functions";

const CHAVE_REF = "validdoc_ref";

/** Guarda o código de indicação vindo de um link ?ref=XXXX. */
export function capturarRef() {
  if (typeof window === "undefined") return;
  const ref = new URLSearchParams(window.location.search).get("ref");
  if (ref && /^[A-Za-z0-9]{4,12}$/.test(ref)) {
    try {
      localStorage.setItem(CHAVE_REF, ref.toUpperCase());
    } catch {
      /* ignore */
    }
    try {
      // Cookie de 10 anos: guarda sempre o último afiliado que indicou.
      document.cookie = `${CHAVE_REF}=${ref.toUpperCase()}; max-age=315360000; path=/; SameSite=Lax`;
    } catch {
      /* ignore */
    }
  }
}

export function lerRef(): string | null {
  try {
    const ls = localStorage.getItem(CHAVE_REF);
    if (ls) return ls;
  } catch {
    /* ignore */
  }
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${CHAVE_REF}=([A-Za-z0-9]{4,12})`));
    if (m?.[1]) return m[1];
  } catch {
    /* ignore */
  }
  return null;
}

/** Garante a conta de paciente do usuário logado (usa o código de indicação salvo). */
export async function prepararContaCliente(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  try {
    await garantirCliente({ data: { ref: lerRef() } });
  } catch {
    /* não bloqueia */
  }
  return true;
}

export function linkIndicacao(codigo: string) {
  // Tela de convite dedicada: quem abre o link cai direto nela, sem passar pela home.
  return `${window.location.origin}/convite?ref=${codigo}`;
}
