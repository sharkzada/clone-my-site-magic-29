export type Cid = { codigo: string; descricao: string; grupo: string };

export const CIDS: Cid[] = [
  // 1. Cabeça, pescoço e órgãos dos sentidos
  { codigo: "G43", descricao: "Enxaqueca", grupo: "Cabeça" },
  { codigo: "G44", descricao: "Outras síndromes de cefaleia", grupo: "Cabeça" },
  { codigo: "R51", descricao: "Cefaleia", grupo: "Cabeça" },
  { codigo: "H10", descricao: "Conjuntivite", grupo: "Olhos" },
  { codigo: "H57.1", descricao: "Dor ocular", grupo: "Olhos" },
  { codigo: "H60", descricao: "Otite externa", grupo: "Ouvido" },
  { codigo: "H66", descricao: "Otite média", grupo: "Ouvido" },
  { codigo: "H81", descricao: "Transtornos da função vestibular (labirintite)", grupo: "Ouvido" },
  { codigo: "R42", descricao: "Tontura e instabilidade", grupo: "Geral" },
  { codigo: "M54.2", descricao: "Cervicalgia", grupo: "Pescoço" },

  // 2. Membros superiores
  { codigo: "M75.0", descricao: "Capsulite adesiva do ombro", grupo: "Ombro" },
  { codigo: "M75.1", descricao: "Síndrome do manguito rotador", grupo: "Ombro" },
  { codigo: "M75.5", descricao: "Bursite do ombro", grupo: "Ombro" },
  { codigo: "M79.6", descricao: "Dor em membro", grupo: "Membros" },
  { codigo: "M77.1", descricao: "Epicondilite lateral", grupo: "Cotovelo" },
  { codigo: "M77.0", descricao: "Epicondilite medial", grupo: "Cotovelo" },
  { codigo: "G56.0", descricao: "Síndrome do túnel do carpo", grupo: "Punho" },
  { codigo: "M65.4", descricao: "Tenossinovite de De Quervain", grupo: "Punho" },
  { codigo: "S40", descricao: "Traumatismo superficial do ombro e do braço", grupo: "Ombro" },
  { codigo: "S50", descricao: "Traumatismo superficial do cotovelo e antebraço", grupo: "Cotovelo" },
  { codigo: "S60", descricao: "Traumatismo superficial do punho e da mão", grupo: "Mão" },

  // 3. Membros inferiores
  { codigo: "M16", descricao: "Coxartrose", grupo: "Quadril" },
  { codigo: "M17", descricao: "Gonartrose", grupo: "Joelho" },
  { codigo: "M23", descricao: "Transtornos internos dos joelhos", grupo: "Joelho" },
  { codigo: "M25.5", descricao: "Dor articular", grupo: "Articulação" },
  { codigo: "M76.5", descricao: "Tendinite patelar", grupo: "Joelho" },
  { codigo: "M77.3", descricao: "Esporão do calcâneo", grupo: "Pé" },
  { codigo: "M72.2", descricao: "Fascite plantar", grupo: "Pé" },
  { codigo: "S83", descricao: "Entorse e distensão do joelho", grupo: "Joelho" },
  { codigo: "S93", descricao: "Entorse e distensão do tornozelo e do pé", grupo: "Tornozelo" },
  { codigo: "I83", descricao: "Varizes dos membros inferiores", grupo: "Pernas" },

  // 4. Coluna e tronco
  { codigo: "M43.1", descricao: "Espondilolistese", grupo: "Coluna" },
  { codigo: "M51", descricao: "Transtornos de discos intervertebrais", grupo: "Coluna" },
  { codigo: "M54.4", descricao: "Lumbago com ciática", grupo: "Lombar" },
  { codigo: "M54.5", descricao: "Dor lombar baixa", grupo: "Lombar" },
  { codigo: "M54.6", descricao: "Dor na coluna torácica", grupo: "Costas" },
  { codigo: "R10", descricao: "Dor abdominal e pélvica", grupo: "Abdômen" },
  { codigo: "R07.4", descricao: "Dor no peito", grupo: "Tórax" },

  // 5. Respiratório
  { codigo: "J01", descricao: "Sinusite aguda", grupo: "Respiratório" },
  { codigo: "J02", descricao: "Faringite aguda", grupo: "Garganta" },
  { codigo: "J03", descricao: "Amigdalite aguda", grupo: "Garganta" },
  { codigo: "J06", descricao: "Infecção aguda das vias aéreas superiores", grupo: "Respiratório" },
  { codigo: "J11", descricao: "Influenza (gripe)", grupo: "Respiratório" },
  { codigo: "J20", descricao: "Bronquite aguda", grupo: "Pulmão" },
  { codigo: "J45", descricao: "Asma", grupo: "Pulmão" },
  { codigo: "U07.1", descricao: "COVID-19", grupo: "Respiratório" },

  // 6. Digestivo
  { codigo: "A09", descricao: "Diarreia e gastroenterite infecciosa", grupo: "Digestivo" },
  { codigo: "K21", descricao: "Doença do refluxo gastroesofágico", grupo: "Estômago" },
  { codigo: "K29", descricao: "Gastrite e duodenite", grupo: "Estômago" },
  { codigo: "K35", descricao: "Apendicite aguda", grupo: "Digestivo" },
  { codigo: "K52", descricao: "Gastroenterites e colites não infecciosas", grupo: "Digestivo" },
  { codigo: "K80", descricao: "Colelitíase", grupo: "Vesícula" },

  // 7. Saúde mental
  { codigo: "F32", descricao: "Episódio depressivo", grupo: "Mental" },
  { codigo: "F33", descricao: "Transtorno depressivo recorrente", grupo: "Mental" },
  { codigo: "F41.0", descricao: "Transtorno de pânico", grupo: "Mental" },
  { codigo: "F41.1", descricao: "Ansiedade generalizada", grupo: "Mental" },
  { codigo: "F43.0", descricao: "Reação aguda ao estresse", grupo: "Mental" },
  { codigo: "F43.1", descricao: "Transtorno de estresse pós-traumático", grupo: "Mental" },
  { codigo: "Z73.0", descricao: "Esgotamento (burnout)", grupo: "Mental" },
  { codigo: "F51.0", descricao: "Insônia não orgânica", grupo: "Mental" },

  // 8. Sintomas gerais, pele e outros
  { codigo: "R50", descricao: "Febre de origem desconhecida", grupo: "Geral" },
  { codigo: "R53", descricao: "Mal-estar e fadiga", grupo: "Geral" },
  { codigo: "R55", descricao: "Síncope e colapso", grupo: "Geral" },
  { codigo: "L20", descricao: "Dermatite atópica", grupo: "Pele" },
  { codigo: "L30", descricao: "Outras dermatites (eczema)", grupo: "Pele" },
  { codigo: "L03", descricao: "Celulite infecciosa da pele", grupo: "Pele" },
  { codigo: "N39.0", descricao: "Infecção do trato urinário", grupo: "Urinário" },
  { codigo: "B35", descricao: "Dermatofitose (micoses)", grupo: "Pele" },
  { codigo: "N94.6", descricao: "Dismenorreia (cólica menstrual)", grupo: "Ginecológico" },

  // 9. Administrativos
  { codigo: "Z02.7", descricao: "Obtenção de atestado médico", grupo: "Administrativo" },
  { codigo: "Z00.0", descricao: "Exame médico geral", grupo: "Administrativo" },
  { codigo: "Z54", descricao: "Convalescença", grupo: "Administrativo" },
];

export function descricaoCid(codigo: string | null | undefined) {
  if (!codigo) return "";
  return CIDS.find((c) => c.codigo === codigo)?.descricao ?? "";
}

export function rotuloCid(codigo: string | null | undefined) {
  if (!codigo) return "";
  const desc = descricaoCid(codigo);
  return desc ? `${codigo} — ${desc}` : codigo;
}

/** Mapa problema principal -> CID */
const POR_PROBLEMA: Record<string, string> = {
  Gastroenterite: "A09",
  "Sintoma de coronavírus": "U07.1",
  Estresse: "F43.0",
  Enxaqueca: "G43",
  "Dor nas costas": "M54.5",
  "Cólica menstrual": "N94.6",
  Cistite: "N39.0",
  "Resfriado / gripe": "J11",
};

/** Mapa sintoma -> CID (usado quando o problema é "Outros" ou não mapeado) */
const POR_SINTOMA: Record<string, string> = {
  Febre: "R50",
  Náusea: "K29",
  Diarreia: "A09",
  "Tosse sem catarro": "J06",
  "Tosse com catarro": "J20",
  "Mal-estar": "R53",
  Fadiga: "R53",
  "Pressão arterial elevada": "R42",
  "O corpo não pode se mover livremente": "M79.6",
  "Evento estressante na vida": "F43.0",
  "Distúrbio do sono": "F51.0",
};

/** Palavras-chave em texto livre -> CID */
const POR_TEXTO: [RegExp, string][] = [
  [/enxaqueca|migran/i, "G43"],
  [/dor de cabe[çc]a|cefaleia/i, "R51"],
  [/tontura|labirint/i, "H81"],
  [/pesco[çc]o|cervical/i, "M54.2"],
  [/ombro/i, "M75.1"],
  [/cotovelo/i, "M77.1"],
  [/punho|t[úu]nel do carpo/i, "G56.0"],
  [/joelho/i, "M25.5"],
  [/tornozelo/i, "S93"],
  [/p[ée] |fascite|calc[âa]neo/i, "M72.2"],
  [/lombar|coluna|h[ée]rnia de disco|ci[áa]tic/i, "M54.5"],
  [/abdom|barriga|est[ôo]mago/i, "R10"],
  [/garganta|amigdal/i, "J03"],
  [/sinusite/i, "J01"],
  [/asma/i, "J45"],
  [/gripe|resfriado|influenza/i, "J11"],
  [/covid|coronav[íi]rus/i, "U07.1"],
  [/refluxo/i, "K21"],
  [/gastrite/i, "K29"],
  [/ansiedade|p[âa]nico/i, "F41.1"],
  [/depress/i, "F32"],
  [/burnout|esgotamento/i, "Z73.0"],
  [/estresse/i, "F43.0"],
  [/urin[áa]ri|cistite/i, "N39.0"],
  [/alergia|dermatite|coceira|ecze/i, "L30"],
  [/febre/i, "R50"],
  [/desmaio|s[íi]ncope/i, "R55"],
];

/** Sugere o CID mais coerente com o que a pessoa selecionou no formulário. */
export function sugerirCid(
  problema?: string | null,
  sintomas?: string[] | null,
  texto?: string | null,
): string {
  if (problema && POR_PROBLEMA[problema]) return POR_PROBLEMA[problema]!;

  const livre = `${problema ?? ""} ${texto ?? ""}`;
  for (const [re, codigo] of POR_TEXTO) if (re.test(livre)) return codigo;

  for (const s of sintomas ?? []) {
    const c = POR_SINTOMA[s];
    if (c) return c;
  }

  for (const [re, codigo] of POR_TEXTO) if (re.test((sintomas ?? []).join(" "))) return codigo;

  return "Z02.7";
}
