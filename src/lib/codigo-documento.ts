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
