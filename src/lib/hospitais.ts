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
 * Logo da instituição. Nome customizado (ex.: “Unimed Centro”) herda a logo
 * da rede quando o início do nome bate com uma matriz conhecida.
 */
export function logoHospital(nome: string | null | undefined) {
  const exata = matrizHospital(nome);
  if (exata) return exata.logo;
  if (!nome) return null;
  const alvo = nome.trim().toLowerCase();
  const porRede = HOSPITAIS.find((h) => {
    const chave = h.nome.split(" ")[0]!.toLowerCase();
    return chave.length >= 3 && (alvo === chave || alvo.startsWith(`${chave} `));
  });
  return porRede?.logo ?? null;
}

/** Nome impresso em “Consultório:”. Exato da lista; senão o texto digitado. */
export function rotuloHospital(nome: string | null | undefined) {
  const exata = matrizHospital(nome);
  if (exata) return exata.rotulo;
  const t = String(nome ?? "").trim();
  return t || null;
}
