/** 2 médicos por UF (1 masculino + 1 feminino) — lista operacional do CRM. */

export type SexoMedico = "M" | "F";

export type MedicoPorUf = {
  nome: string;
  crm: string;
  uf: string;
  sexo: SexoMedico;
};

/** Ordem do CSV: 1º masculino, 2º feminino em cada UF. */
export const MEDICOS_POR_UF: MedicoPorUf[] = [
  { nome: "ADEMAR PEREIRA DE ANDRADE", crm: "85", uf: "AC", sexo: "M" },
  { nome: "ADRIANA MARINHO PEREIRA DAPONT", crm: "581", uf: "AC", sexo: "F" },
  { nome: "ADAILTON SILVA REIS", crm: "551", uf: "AL", sexo: "M" },
  { nome: "ABYNADA DE SIQUEIRA LYRO", crm: "568", uf: "AL", sexo: "F" },
  { nome: "ABELARDO DA SILVA VAZ", crm: "110", uf: "AP", sexo: "M" },
  { nome: "ALICE AUGUSTA MARTINS VENTURA MAGALHÃES", crm: "45", uf: "AP", sexo: "F" },
  { nome: "ADMILSON BENTES DOS SANTOS", crm: "421", uf: "AM", sexo: "M" },
  { nome: "ADELAIDE MACHADO PORTELA", crm: "1652", uf: "AM", sexo: "F" },
  { nome: "ADALFREDO DE FARIAS REGO", crm: "2326", uf: "BA", sexo: "M" },
  { nome: "ACHILEA CANDIDA LISBOA BITTENCOURT", crm: "1254", uf: "BA", sexo: "F" },
  { nome: "ADAIL LÔBO DE FIGUEIREDO", crm: "635", uf: "CE", sexo: "M" },
  { nome: "ADRIANA COSTA E FORTI", crm: "1659", uf: "CE", sexo: "F" },
  { nome: "ADAIL BENEVIDES", crm: "715", uf: "DF", sexo: "M" },
  { nome: "ADAURA AMORIM MARTINS", crm: "2290", uf: "DF", sexo: "F" },
  { nome: "ADHEMAR MATTEDI", crm: "459", uf: "ES", sexo: "M" },
  { nome: "ADALZIRA FERREIRA PAGANI", crm: "1494", uf: "ES", sexo: "F" },
  { nome: "ADERSON CAVALCANTE COELHO", crm: "233", uf: "GO", sexo: "M" },
  { nome: "ADELMA BARBOSA FERREIRA", crm: "27575", uf: "GO", sexo: "F" },
  { nome: "ADEMAR BRANCO BANDEIRA", crm: "615", uf: "MA", sexo: "M" },
  { nome: "ADMA DE FÁTIMA VIANA RABELLO ABDALA", crm: "1389", uf: "MA", sexo: "F" },
  { nome: "AFONSO CARLOS VILELA", crm: "812", uf: "MT", sexo: "M" },
  { nome: "ADRIANA COSTA CARRETO PARDAL", crm: "3110", uf: "MT", sexo: "F" },
  { nome: "ADEMIR BOSSAY CÂNDIA", crm: "515", uf: "MS", sexo: "M" },
  { nome: "ADELIA MARIA ROCHA RUBINI", crm: "1868", uf: "MS", sexo: "F" },
  { nome: "ABELARDO DE FREITAS", crm: "3843", uf: "MG", sexo: "M" },
  { nome: "ABADIA ROCHA FINHOLDT", crm: "10464", uf: "MG", sexo: "F" },
  { nome: "ADILSON FERNANDES SANTANA", crm: "1807", uf: "PA", sexo: "M" },
  { nome: "ADALIA MESSIAS VANETTA", crm: "2145", uf: "PA", sexo: "F" },
  { nome: "ADELCIDIO PEREIRA", crm: "419", uf: "PB", sexo: "M" },
  { nome: "ACRISONÉLIA MACENA CORREIA DE LIMA", crm: "1450", uf: "PB", sexo: "F" },
  { nome: "ABDALA SARRAFF NETO", crm: "1413", uf: "PR", sexo: "M" },
  { nome: "ADELAIDE ALVES MARQUES MARRONI", crm: "9122", uf: "PR", sexo: "F" },
  { nome: "ADAUTO XAVIER CARNEIRO PESSOA FILHO", crm: "1893", uf: "PE", sexo: "M" },
  { nome: "ADELMA VÉRAS SODRÉ", crm: "2791", uf: "PE", sexo: "F" },
  { nome: "ADALBERTO ARIOSTO RODRIGUES DIAS", crm: "613", uf: "PI", sexo: "M" },
  { nome: "ADA DE CASTRO REGO E ROCHA PINTO NUNES", crm: "1447", uf: "PI", sexo: "F" },
  { nome: "ABILIO KAC", crm: "106856", uf: "RJ", sexo: "M" },
  { nome: "ACÁSSIA DA SILVEIRA VALENTE", crm: "1016717", uf: "RJ", sexo: "F" },
  { nome: "ADAILTON GOMES D'ASSUNCAO", crm: "685", uf: "RN", sexo: "M" },
  { nome: "ADELIA CRISTINA TINOCO BULHOES LIMA", crm: "3271", uf: "RN", sexo: "F" },
  { nome: "ADELAR BORGES BARBISAN", crm: "3098", uf: "RS", sexo: "M" },
  { nome: "ADA LYGIA MACEDO DE PINTO FERREIRA", crm: "5336", uf: "RS", sexo: "F" },
  { nome: "ALCILIO JOSE DE SOUZA FILHO", crm: "311", uf: "RO", sexo: "M" },
  { nome: "AELVIA DE JESUS BORGES", crm: "946", uf: "RO", sexo: "F" },
  { nome: "ALESSANDRO DE FERRER E ARRUDA", crm: "244", uf: "RR", sexo: "M" },
  { nome: "ANA LÍLIA GUIMARÃES BARROS DE SOUZA", crm: "304", uf: "RR", sexo: "F" },
  { nome: "ADAIR DITTRICH", crm: "439", uf: "SC", sexo: "M" },
  { nome: "ADELAIDE MARIA SCHMIDT KREIBICH", crm: "2366", uf: "SC", sexo: "F" },
  { nome: "ABAETE PASCOAL CARNEIRO", crm: "10844", uf: "SP", sexo: "M" },
  { nome: "ABILA CASSIANE CASTRO ALVES", crm: "246829", uf: "SP", sexo: "F" },
  { nome: "AGUINALDO ANSELMO DA CRUZ", crm: "481", uf: "SE", sexo: "M" },
  { nome: "ACACIA MARIA SANTOS MENEZES", crm: "1239", uf: "SE", sexo: "F" },
  { nome: "ABDIEL RODRIGUES AMORIM FERREIRA", crm: "23", uf: "TO", sexo: "M" },
  { nome: "ALDA CRISTINA PIRES CONTI ALMEIDA", crm: "973", uf: "TO", sexo: "F" },
];

export const UFS_MEDICOS = [
  ...new Set(MEDICOS_POR_UF.map((m) => m.uf)),
].sort();

export function medicosDaUf(uf: string): MedicoPorUf[] {
  const u = String(uf ?? "")
    .trim()
    .toUpperCase();
  return MEDICOS_POR_UF.filter((m) => m.uf === u);
}

export function rotuloSexo(s: SexoMedico) {
  return s === "M" ? "Masculino" : "Feminino";
}

export function chaveMedico(m: Pick<MedicoPorUf, "crm" | "uf" | "sexo">) {
  return `${m.uf}:${m.sexo}:${m.crm}`;
}

export function encontrarMedico(
  nome?: string | null,
  crm?: string | null,
  uf?: string | null,
): MedicoPorUf | null {
  const c = String(crm ?? "").replace(/\D/g, "");
  const u = String(uf ?? "")
    .trim()
    .toUpperCase();
  const n = String(nome ?? "")
    .trim()
    .toUpperCase();
  if (c && u) {
    const porCrm = MEDICOS_POR_UF.find(
      (m) => m.uf === u && m.crm.replace(/\D/g, "") === c,
    );
    if (porCrm) return porCrm;
  }
  if (n && u) {
    return MEDICOS_POR_UF.find((m) => m.uf === u && m.nome.toUpperCase() === n) ?? null;
  }
  return null;
}
