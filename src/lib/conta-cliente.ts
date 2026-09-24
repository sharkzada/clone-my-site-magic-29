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
  }
}

export function lerRef(): string | null {
  try {
    return localStorage.getItem(CHAVE_REF);
  } catch {
    return null;
  }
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
  return `${window.location.origin}/?ref=${codigo}`;
}
