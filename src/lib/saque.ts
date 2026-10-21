/** Valor mínimo que o afiliado deve receber no Pix. */
export const MIN_SAQUE_PIX = 15;

/**
 * Taxa fixa do saque Pix (HubPay desconta do valor enviado).
 * O afiliado digita o bruto (saldo debitado); o líquido no Pix é bruto − taxa.
 */
export const TAXA_SAQUE_PIX = 1;

/** Mínimo a digitar/debitar do saldo (Pix mínimo + taxa). */
export const MIN_DEBITO_SAQUE = MIN_SAQUE_PIX + TAXA_SAQUE_PIX;

/** Valor líquido do Pix a partir do total debitado do saldo. */
export function valorLiquidoSaque(debitoBruto: number): number {
  const bruto = Number(debitoBruto) || 0;
  if (bruto <= TAXA_SAQUE_PIX) return 0;
  return Math.round((bruto - TAXA_SAQUE_PIX) * 100) / 100;
}
