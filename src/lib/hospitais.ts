import amilLogo from "@/assets/hospitais/amil-matriz.png.asset.json";
import bradescoLogo from "@/assets/hospitais/bradesco-matriz.png.asset.json";
import ubsLogo from "@/assets/hospitais/ubs-matriz.png.asset.json";
import unimedLogo from "@/assets/hospitais/unimed-limpo.png.asset.json";
import hapvidaLogo from "@/assets/hospitais/hapvida-matriz.png.asset.json";
import susLogo from "@/assets/hospitais/sus-matriz.png.asset.json";
import saoCamiloLogo from "@/assets/hospitais/sao-camilo-matriz.png.asset.json";
import upaLogo from "@/assets/hospitais/upa-matriz.png.asset.json";

/**
 * Matriz por hospital: cada instituição tem sua logo oficial (extraída do PDF
 * matriz) e o rótulo exato que deve sair impresso no atestado.
 */
export const HOSPITAIS = [
  { nome: "Amil", rotulo: "Amil", logo: amilLogo.url },
  { nome: "Bradesco Saúde", rotulo: "Bradesco Saúde", logo: bradescoLogo.url },
  { nome: "UBS - Unidade Básica de Saúde", rotulo: "UBS", logo: ubsLogo.url },
  { nome: "Unimed", rotulo: "UNIMED", logo: unimedLogo.url },
  { nome: "Unimed Rio Preto", rotulo: "Unimed Rio Preto", logo: unimedLogo.url },
  {
    nome: "Unimed Hospital da Criança",
    rotulo: "Unimed Hospital da Criança",
    logo: unimedLogo.url,
  },
  { nome: "Hapvida", rotulo: "Hapvida", logo: hapvidaLogo.url },
  { nome: "SUS", rotulo: "SUS", logo: susLogo.url },
  { nome: "Hospital São Camilo", rotulo: "SÃO CAMILO", logo: saoCamiloLogo.url },
  { nome: "UPA", rotulo: "UPA", logo: upaLogo.url },
];

export type MatrizHospital = (typeof HOSPITAIS)[number];

/** Só casa nome/rótulo exato — não reescreve “Unimed Rio Preto” como “UNIMED”. */
export function matrizHospital(nome: string | null | undefined): MatrizHospital | null {
  if (!nome) return null;
  const alvo = nome.trim().toLowerCase();
  return (
    HOSPITAIS.find((h) => h.nome.toLowerCase() === alvo) ??
    HOSPITAIS.find((h) => h.rotulo.toLowerCase() === alvo) ??
    null
  );
}

/**
 * Prefixos de rede que podem herdar logo em nome customizado
 * (ex.: “Unimed Centro” → logo Unimed).
 * Nunca usar “Hospital” — senão qualquer “Hospital Regional …” virava São Camilo.
 */
const PREFIXOS_LOGO_REDE = [
  "unimed",
  "amil",
  "hapvida",
  "bradesco",
  "ubs",
  "sus",
  "upa",
] as const;

/**
 * Logo da instituição.
 * 1) Nome/rótulo exato da lista
 * 2) Prefixo de rede conhecido (Unimed, Amil…)
 * 3) São Camilo só se o texto citar “camilo”
 */
export function logoHospital(nome: string | null | undefined) {
  const exata = matrizHospital(nome);
  if (exata) return exata.logo;
  if (!nome) return null;
  const alvo = nome.trim().toLowerCase();

  for (const rede of PREFIXOS_LOGO_REDE) {
    if (alvo === rede || alvo.startsWith(`${rede} `) || alvo.startsWith(`${rede}-`)) {
      const h =
        HOSPITAIS.find((x) => x.nome.toLowerCase() === rede) ??
        HOSPITAIS.find((x) => x.nome.toLowerCase().startsWith(`${rede} `)) ??
        HOSPITAIS.find((x) => x.rotulo.toLowerCase() === rede);
      if (h) return h.logo;
    }
  }

  if (/c[aá]milo/i.test(alvo)) {
    return HOSPITAIS.find((h) => /camilo/i.test(h.nome))?.logo ?? null;
  }

  return null;
}

/** Nome impresso em “Consultório:”. Exato da lista; senão o texto digitado. */
export function rotuloHospital(nome: string | null | undefined) {
  const exata = matrizHospital(nome);
  if (exata) return exata.rotulo;
  const t = String(nome ?? "").trim();
  return t || null;
}

/** True se a URL é logo de alguma matriz do catálogo (Amil, São Camilo…). */
export function ehLogoMatrizCatalogo(url: string | null | undefined): boolean {
  const u = String(url ?? "").trim();
  if (!u) return false;
  if (HOSPITAIS.some((h) => h.logo === u)) return true;
  // Assets empacotados / paths antigos.
  return /sao-camilo|amil-matriz|bradesco-matriz|ubs-matriz|unimed|hapvida-matriz|sus-matriz|upa-matriz/i.test(
    u,
  );
}
