import { useEffect, useState } from "react";

export type Consentimento = {
  necessarios: true;
  analytics: boolean;
  marketing: boolean;
  data: string;
  versao: number;
};

export const VERSAO_CONSENTIMENTO = 1;
const CHAVE = "validdoc:consentimento";
const EVENTO = "validdoc:consentimento-mudou";
export const EVENTO_ABRIR_PREFERENCIAS = "validdoc:abrir-cookies";

export function lerConsentimento(): Consentimento | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const valor = JSON.parse(bruto) as Consentimento;
    if (valor.versao !== VERSAO_CONSENTIMENTO) return null;
    return valor;
  } catch {
    return null;
  }
}

export function salvarConsentimento(escolha: { analytics: boolean; marketing: boolean }) {
  const valor: Consentimento = {
    necessarios: true,
    analytics: escolha.analytics,
    marketing: escolha.marketing,
    data: new Date().toISOString(),
    versao: VERSAO_CONSENTIMENTO,
  };
  window.localStorage.setItem(CHAVE, JSON.stringify(valor));
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: valor }));
  return valor;
}

export function limparConsentimento() {
  window.localStorage.removeItem(CHAVE);
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: null }));
}

export function abrirPreferenciasCookies() {
  window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_PREFERENCIAS));
}

/** Consentimento atual (null enquanto o visitante ainda não decidiu). */
export function useConsentimento() {
  const [consentimento, setConsentimento] = useState<Consentimento | null>(null);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    setConsentimento(lerConsentimento());
    setCarregado(true);
    const aoMudar = () => setConsentimento(lerConsentimento());
    window.addEventListener(EVENTO, aoMudar);
    return () => window.removeEventListener(EVENTO, aoMudar);
  }, []);

  return { consentimento, carregado };
}
