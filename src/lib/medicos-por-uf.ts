/** 2 médicos por UF (clínica médica) — lista operacional do CRM. */

export type SexoMedico = "M" | "F";

export type MedicoPorUf = {
  nome: string;
  crm: string;
  uf: string;
  sexo: SexoMedico;
};

/** Fonte: medicos_clinica_medica_2_por_uf.csv — sexo inferido pelo nome. */
export const MEDICOS_POR_UF: MedicoPorUf[] = [
  { nome: "ABRAAO DE ALENCAR MIRANDA", crm: "1109", uf: "AC", sexo: "M" },
  { nome: "ALBA WALDILENE COÊLHO BATISTA DANTAS", crm: "952", uf: "AC", sexo: "F" },
  { nome: "ADEILTON JOSE DOS SANTOS", crm: "1947", uf: "AL", sexo: "M" },
  { nome: "ADELMO ARTUR RAIMUNDO MACHADO", crm: "9003", uf: "AL", sexo: "M" },
  { nome: "ADIVALDO VITOR BARROS DE OLIVEIRA JUNIOR", crm: "565", uf: "AP", sexo: "M" },
  { nome: "ADRIANNE DUARTE RIBEIRO LOPES", crm: "1033", uf: "AP", sexo: "F" },
  { nome: "ABRAAO FERREIRA NOBRE", crm: "4649", uf: "AM", sexo: "M" },
  { nome: "ADRIANA ANDRADE RAPOSO", crm: "3222", uf: "AM", sexo: "F" },
  { nome: "ABELARDO FRANCO FILHO", crm: "34429", uf: "BA", sexo: "M" },
  { nome: "ABRÃO ELIAS KHOURI", crm: "32407", uf: "BA", sexo: "M" },
  { nome: "ACRÍZIO DEDÊ SILVA NETO", crm: "10288", uf: "CE", sexo: "M" },
  { nome: "ACÁCIO VIEIRA MACHADO LEITE", crm: "19036", uf: "CE", sexo: "M" },
  { nome: "AARON DOS SANTOS DE OLIVEIRA TRUBIAN", crm: "32367", uf: "DF", sexo: "M" },
  { nome: "ADAIR DA SILVA ROSA JÚNIOR", crm: "27224", uf: "DF", sexo: "M" },
  { nome: "ABEL SANT'ANNA JUNIOR", crm: "1952", uf: "ES", sexo: "M" },
  { nome: "ADALBERTA LIMA MARTINS", crm: "4249", uf: "ES", sexo: "F" },
  { nome: "ABRAHÃO ISSA NETO", crm: "1718", uf: "GO", sexo: "M" },
  { nome: "ADELINO ARAUJO DOS SANTOS", crm: "1788", uf: "GO", sexo: "M" },
  { nome: "ABNER DE OLIVEIRA FREIRE", crm: "10596", uf: "MA", sexo: "M" },
  { nome: "ADEMAR RIBEIRO MORAES NETO", crm: "7754", uf: "MA", sexo: "M" },
  { nome: "ABDON SALAM KHALED KARHAWI", crm: "3144", uf: "MT", sexo: "M" },
  { nome: "ADELMAR FELIX DE MACEDO", crm: "13407", uf: "MT", sexo: "M" },
  { nome: "ADRIANA DOS SANTOS CARVALHO", crm: "13093", uf: "MS", sexo: "F" },
  { nome: "ADRIANA LUGO FERRACHINI", crm: "5486", uf: "MS", sexo: "F" },
  { nome: "ABDENACK ESTEVES TRINDADE", crm: "25324", uf: "MG", sexo: "M" },
  { nome: "ABELARDO FRANCO FILHO", crm: "87094", uf: "MG", sexo: "M" },
  { nome: "ADALBERTO ROSA NETO", crm: "13330", uf: "PA", sexo: "M" },
  { nome: "ADINOR JUNIOR DINIZ PINHEIRO", crm: "12975", uf: "PA", sexo: "M" },
  { nome: "ADEMAR PEREIRA BRASILEIRO SEGUNDO", crm: "6269", uf: "PB", sexo: "M" },
  { nome: "ADEMILSON DE ALMEIDA CHAGAS", crm: "4064", uf: "PB", sexo: "M" },
  { nome: "ABDUL RAZZAK MOHAMAD KADRI", crm: "9738", uf: "PR", sexo: "M" },
  { nome: "ABEL ESTEVES SOARES", crm: "12733", uf: "PR", sexo: "M" },
  { nome: "ABDIAS PEREIRA DINIZ NETO", crm: "29106", uf: "PE", sexo: "M" },
  { nome: "ADELMO ARTUR RAIMUNDO MACHADO", crm: "32673", uf: "PE", sexo: "M" },
  { nome: "ABIMAEL JOSÉ DO NASCIMENTO LIMA", crm: "7428", uf: "PI", sexo: "M" },
  { nome: "ACÁCIO FERREIRA NUNES", crm: "6972", uf: "PI", sexo: "M" },
  { nome: "ABILIO MOURA CARDOSO LOPES", crm: "812641", uf: "RJ", sexo: "M" },
  { nome: "ABNER DAVID FADLALLAH", crm: "1209655", uf: "RJ", sexo: "M" },
  { nome: "VERÔNICA HÜHNE DE VASCONCELLOS", crm: "52-1106937", uf: "RJ", sexo: "F" },
  { nome: "ADALBERTO ATSUSHI HAMAGUCHI PORTO", crm: "8612", uf: "RN", sexo: "M" },
  { nome: "ADEMAR ALEXANDRE DE MORAIS", crm: "4951", uf: "RN", sexo: "M" },
  { nome: "ABDALLA JUMA ABDALLA ABDEL HAMID", crm: "17972", uf: "RS", sexo: "M" },
  { nome: "ABDIAS BAPTISTA DE MELLO NETO", crm: "30400", uf: "RS", sexo: "M" },
  { nome: "ACÁCIO FERNANDES DE SOUZA FILHO", crm: "6445", uf: "RO", sexo: "M" },
  { nome: "ADALBERTO MACHADO COELHO", crm: "2287", uf: "RO", sexo: "M" },
  { nome: "ADERBAL ALVES DE FIGUEIREDO FILHO", crm: "197", uf: "RR", sexo: "M" },
  { nome: "ADRIA CARINE DOS REIS DE MELO", crm: "2327", uf: "RR", sexo: "F" },
  { nome: "ABIRAN DALRI MERIZIO", crm: "26718", uf: "SC", sexo: "M" },
  { nome: "ACIR RACHID FILHO", crm: "27629", uf: "SC", sexo: "M" },
  { nome: "AARON FROEDE SANTOS", crm: "165509", uf: "SP", sexo: "M" },
  { nome: "ABDO LATIF FARES", crm: "163120", uf: "SP", sexo: "M" },
  { nome: "ADRIANA MOTA CARNAUBA", crm: "2196", uf: "SE", sexo: "F" },
  { nome: "ADRIANO COUTO SOUZA", crm: "2527", uf: "SE", sexo: "M" },
  { nome: "ADLAI DE LIMA LUSTOSA", crm: "2082", uf: "TO", sexo: "M" },
  { nome: "ADRIANA REIS BITTENCOURT SILVA", crm: "3749", uf: "TO", sexo: "F" },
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
