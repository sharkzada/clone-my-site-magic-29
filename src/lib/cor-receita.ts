/** Cor do papel da receita médica. Gravada em extras como `papel:#RRGGBB`. */

export const COR_BRANCA = "#FFFFFF";
export const COR_AZUL = "#B9D9F7";
export const COR_VERMELHA = "#F8D4D4";
/** Azul bem claro medido na receita de controle especial de referência. */
export const COR_PERSONALIZADA_PADRAO = "#DCEBFA";

export const ABAS_COR_RECEITA = [
  { id: "branca", rotulo: "Branca", cor: COR_BRANCA },
  { id: "azul", rotulo: "Azul", cor: COR_AZUL },
  { id: "vermelha", rotulo: "Vermelha", cor: COR_VERMELHA },
] as const;

const PREFIXO = "papel:";

export function ehReceitaMedica(titulo: string | null | undefined): boolean {
  return /RECEITA|PRESCRI/.test(String(titulo ?? "").toUpperCase());
}

export function normalizarHex(bruto: string | null | undefined): string | null {
  const m = String(bruto ?? "")
    .trim()
    .match(/^#?([0-9a-fA-F]{6})$/);
  if (!m?.[1]) return null;
  return `#${m[1].toUpperCase()}`;
}

/** Mantém o papel legível: qualquer escolha escura vira um tom tão claro quanto a amostra. */
export function clarearPapel(bruto: string | null | undefined): string {
  const hex = normalizarHex(bruto) ?? COR_PERSONALIZADA_PADRAO;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const media = (r + g + b) / 3;
  const alvo = 220;
  if (media >= alvo) return hex;
  const t = (alvo - media) / (255 - media);
  const mix = (c: number) => Math.round(c + (255 - c) * t);
  const h = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();
  return `#${h(mix(r))}${h(mix(g))}${h(mix(b))}`;
}

export function abaDaCor(cor: string | null | undefined): "branca" | "azul" | "vermelha" | "personalizada" {
  const hex = normalizarHex(cor) ?? COR_BRANCA;
  if (hex === COR_BRANCA) return "branca";
  if (hex === COR_AZUL) return "azul";
  if (hex === COR_VERMELHA) return "vermelha";
  return "personalizada";
}

export function lerCorPapel(extras: string[] | null | undefined): string | null {
  for (const bruto of extras ?? []) {
    const e = String(bruto ?? "").trim();
    if (e.toLowerCase().startsWith(PREFIXO)) return normalizarHex(e.slice(PREFIXO.length));
  }
  return null;
}

/** Troca a tag de cor. `null` remove. A tag fica na frente pra não cair no limite de extras. */
export function comCorPapel(extras: string[] | null | undefined, cor: string | null | undefined): string[] {
  const base = (extras ?? []).filter((e) => !String(e ?? "").trim().toLowerCase().startsWith(PREFIXO));
  const hex = normalizarHex(cor);
  if (!hex) return base.slice(0, 12);
  return [`${PREFIXO}${hex}`, ...base].slice(0, 12);
}

export function ehTagCorPapel(extra: string | null | undefined): boolean {
  return String(extra ?? "").trim().toLowerCase().startsWith(PREFIXO);
}
