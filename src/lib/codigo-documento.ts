/** Prefixo CFMP-XX-XXXXXXXX — XX identifica o tipo do documento. */
export type PrefixoCfmp = "AT" | "RM" | "EM" | "RC" | "EX";

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function gerarCodigoCfmp(tipo: PrefixoCfmp) {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALFABETO[Math.floor(Math.random() * ALFABETO.length)];
  return `CFMP-${tipo}-${s}`;
}

export function gerarCodigoAtestado() {
  return gerarCodigoCfmp("AT");
}

/** Já está no padrão CFMP-AT-XXXXXXXX. */
export function ehCodigoCfmpAtestado(codigo: string) {
  return /^CFMP-AT-[A-Z0-9]{8}$/i.test(String(codigo ?? "").trim());
}

/**
 * Promove código curto legado (ex.: 4RH34Y4G) para CFMP-AT-4RH34Y4G.
 * Se já for CFMP-AT-…, devolve como está. Caso inválido, gera um novo.
 */
export function promoverCodigoAtestado(codigoAtual: string) {
  const c = String(codigoAtual ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (ehCodigoCfmpAtestado(c)) return c;
  // Legado alfanumérico curto sem hífen → reaproveita o sufixo.
  if (/^[A-Z0-9]{6,12}$/.test(c)) {
    const sufixo = (c + "XXXXXXXX").slice(0, 8);
    return `CFMP-AT-${sufixo}`;
  }
  return gerarCodigoAtestado();
}

/** Encaminhamento / relatório / receita / exame (não atestado). */
export function ehCodigoEncaminhamento(codigo: string) {
  return /^CFMP-(RM|EM|RC|EX)-/i.test(String(codigo ?? "").trim());
}

/** Atestado novo (CFMP-AT-…) ou código curto legado. */
export function ehCodigoAtestado(codigo: string) {
  const c = String(codigo ?? "").trim().toUpperCase();
  if (!c) return false;
  if (c.startsWith("CFMP-AT-")) return true;
  if (ehCodigoEncaminhamento(c) || c.startsWith("COB-")) return false;
  // Legado: códigos curtos sem CFMP-
  return !c.startsWith("CFMP-");
}

export function prefixoPorTipoDocumento(tipo: string): PrefixoCfmp {
  const t = tipo.toUpperCase();
  if (t.includes("ENCAMINHAMENTO")) return "EM";
  if (t.includes("RECEITA")) return "RC";
  if (t.includes("EXAME")) return "EX";
  return "RM";
}
