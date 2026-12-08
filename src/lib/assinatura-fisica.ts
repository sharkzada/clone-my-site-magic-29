/**
 * Matriz clássica com assinatura física (Celso).
 * Cada instituição tem logo própria extraída dos PDFs PREVIA/PRONTO;
 * a assinatura manuscrita é única e só aparece no documento validado.
 */

export type TipoAssinatura = "digital" | "fisica";

export const EXTRA_ASSINATURA_FISICA = "assinatura_fisica";

/** Médico da matriz física (extraído dos PDFs Celso). */
export const MEDICO_ASSINATURA_FISICA = {
  medico_nome: "CELSO JOSE CISNEIROS WANDERLEY",
  medico_crm: "197965",
  medico_uf: "RJ",
} as const;

/** PNG estático — mesma assinatura em todas as instituições. */
export const ASSINATURA_FISICA_URL = "/matrizes-celso/assinatura-celso.png";

/** Logos oficiais da matriz Celso por hospital (pasta public/matrizes-celso). */
const LOGOS_MATRIZ_FISICA: { match: RegExp; url: string; rotulo: string }[] = [
  { match: /amil/i, url: "/matrizes-celso/logo-amil.png", rotulo: "Amil" },
  { match: /bradesco/i, url: "/matrizes-celso/logo-bradesco.png", rotulo: "Bradesco Saúde" },
  { match: /hapvida|hapvda/i, url: "/matrizes-celso/logo-hapvida.png", rotulo: "Hapvida" },
  { match: /\bsus\b/i, url: "/matrizes-celso/logo-sus.png", rotulo: "SUS" },
  { match: /camilo/i, url: "/matrizes-celso/logo-sao-camilo.png", rotulo: "SÃO CAMILO" },
  { match: /\bubs\b/i, url: "/matrizes-celso/logo-ubs.png", rotulo: "UBS" },
  { match: /unimed/i, url: "/matrizes-celso/logo-unimed.png", rotulo: "UNIMED" },
  { match: /\bupa\b/i, url: "/matrizes-celso/logo-upa.png", rotulo: "UPA" },
];

export function logoMatrizFisica(hospital: string | null | undefined): string | null {
  const nome = String(hospital ?? "").trim();
  if (!nome) return null;
  return LOGOS_MATRIZ_FISICA.find((l) => l.match.test(nome))?.url ?? null;
}

export function rotuloMatrizFisica(hospital: string | null | undefined): string | null {
  const nome = String(hospital ?? "").trim();
  if (!nome) return null;
  return LOGOS_MATRIZ_FISICA.find((l) => l.match.test(nome))?.rotulo ?? null;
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
