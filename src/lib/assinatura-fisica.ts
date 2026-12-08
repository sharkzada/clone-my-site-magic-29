/**
 * Matriz clássica com assinatura física (carimbo padrão).
 * Logos coloridas = mesmas da matriz digital (HOSPITAIS).
 * O carimbo usa o nome/CRM do médico escolhido no sistema;
 * a assinatura só aparece no documento validado.
 */

import { logoHospital, rotuloHospital } from "./hospitais";

export type TipoAssinatura = "digital" | "fisica";

export const EXTRA_ASSINATURA_FISICA = "assinatura_fisica";

/** Fallback se o modelo ainda não tiver médico (legado / PDF Celso). */
export const MEDICO_ASSINATURA_FISICA = {
  medico_nome: "CELSO JOSE CISNEIROS WANDERLEY",
  medico_crm: "197965",
  medico_uf: "RJ",
} as const;

/**
 * PNG legado (nome/CRM do Celso embutidos). Mantido só como marcador de
 * “usa carimbo físico”; o carimbo em si é renderizado com o médico atual.
 */
export const ASSINATURA_FISICA_URL = "/matrizes-celso/assinatura-celso.png";

/** Rubrica preta extraída dos PDFs PRONTO Celso (fixa; nome/CRM mudam no carimbo). */
export const RUBRICA_FISICA_URL = "/matrizes-celso/rubrica-padrao.png";

/** Mesma logo colorida da matriz digital. */
export function logoMatrizFisica(hospital: string | null | undefined): string | null {
  return logoHospital(hospital);
}

/** Mesmo rótulo oficial da matriz digital. */
export function rotuloMatrizFisica(hospital: string | null | undefined): string | null {
  return rotuloHospital(hospital);
}

export function ehAssinaturaFisica(extras: string[] | null | undefined): boolean {
  return (extras ?? []).some((e) => String(e).trim().toLowerCase() === EXTRA_ASSINATURA_FISICA);
}

export function comExtraAssinaturaFisica(extras: string[] | null | undefined): string[] {
  const base = (extras ?? []).filter(
    (e) => String(e).trim().toLowerCase() !== EXTRA_ASSINATURA_FISICA,
  );
  return [...base, EXTRA_ASSINATURA_FISICA].slice(0, 10);
}
