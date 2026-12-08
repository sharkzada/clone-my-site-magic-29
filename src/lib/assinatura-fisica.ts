/**
 * Matriz de assinatura física (Celso) — uma imagem única para todas as instituições.
 * Prévia: sem a imagem. Documento validado: mostra a assinatura manuscrita (sem selo ICP).
 */

export type TipoAssinatura = "digital" | "fisica";

export const EXTRA_ASSINATURA_FISICA = "assinatura_fisica";

/** Médico da matriz física (extraído dos PDFs Celso). */
export const MEDICO_ASSINATURA_FISICA = {
  medico_nome: "CELSO JOSE CISNEIROS WANDERLEY",
  medico_crm: "197965",
  medico_uf: "SP",
} as const;

/** PNG estático em /public — mesma assinatura em Amil, Hapvida, Unimed, etc. */
export const ASSINATURA_FISICA_URL = "/assinatura-celso-fisica.png";

export function ehAssinaturaFisica(extras: string[] | null | undefined): boolean {
  return (extras ?? []).some((e) => String(e).trim().toLowerCase() === EXTRA_ASSINATURA_FISICA);
}

export function comExtraAssinaturaFisica(extras: string[] | null | undefined): string[] {
  const base = (extras ?? []).filter(
    (e) => String(e).trim().toLowerCase() !== EXTRA_ASSINATURA_FISICA,
  );
  return [...base, EXTRA_ASSINATURA_FISICA].slice(0, 10);
}
