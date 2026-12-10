/**
 * Comprovante da validação (PDF ou foto).
 * Preferência: coluna `comprovante_pagamento`.
 * Fallback (sem migration): bloco marcado em `observacoes_admin`.
 */

const INICIO = "[[COMPROVANTE_PAGAMENTO]]";
const FIM = "[[/COMPROVANTE_PAGAMENTO]]";

function ehDataUrlComprovante(s: string) {
  return (
    s.startsWith("data:application/pdf") ||
    s.startsWith("data:image/jpeg") ||
    s.startsWith("data:image/jpg") ||
    s.startsWith("data:image/png") ||
    s.startsWith("data:image/webp")
  );
}

export function extrairComprovantePdf(item: {
  comprovante_pagamento?: string | null;
  observacoes_admin?: string | null;
}): string {
  const direto = String(item.comprovante_pagamento ?? "").trim();
  if (ehDataUrlComprovante(direto)) return direto;

  const obs = String(item.observacoes_admin ?? "");
  const i = obs.indexOf(INICIO);
  const f = obs.indexOf(FIM);
  if (i < 0 || f <= i) return "";
  const bloco = obs.slice(i + INICIO.length, f).trim();
  return ehDataUrlComprovante(bloco) ? bloco : "";
}

export function temComprovantePdf(item: {
  comprovante_pagamento?: string | null;
  observacoes_admin?: string | null;
}): boolean {
  return !!extrairComprovantePdf(item);
}

/** Remove o bloco do comprovante e devolve só as observações “normais”. */
export function observacoesSemComprovante(obs: string | null | undefined): string {
  const s = String(obs ?? "");
  const i = s.indexOf(INICIO);
  const f = s.indexOf(FIM);
  if (i < 0 || f < 0) return s.trim();
  return `${s.slice(0, i)}${s.slice(f + FIM.length)}`.replace(/\n{3,}/g, "\n\n").trim();
}

/** Injeta/atualiza o PDF no texto de observações (fallback sem coluna). */
export function observacoesComComprovante(
  obsAtual: string | null | undefined,
  pdfDataUrl: string,
): string {
  const limpo = observacoesSemComprovante(obsAtual);
  const bloco = `${INICIO}\n${pdfDataUrl}\n${FIM}`;
  return limpo ? `${limpo}\n\n${bloco}` : bloco;
}

export function normalizarItemComComprovante<
  T extends {
    comprovante_pagamento?: string | null;
    observacoes_admin?: string | null;
  },
>(item: T): T & { comprovante_pagamento: string | null } {
  const pdf = extrairComprovantePdf(item);
  return { ...item, comprovante_pagamento: pdf || null };
}
