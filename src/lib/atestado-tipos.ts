export type AtestadoStatus = "pendente" | "validado" | "recusado" | "cancelado";

export type AtestadoRegistro = {
  id: string;
  codigo: string;
  status: AtestadoStatus;
  paciente_nome: string;
  cpf: string | null;
  nascimento?: string | null;
  endereco?: string | null;
  cep?: string | null;
  emitido_em?: string | null;
  email: string | null;
  telefone: string;
  cidade: string | null;
  estado: string | null;
  problema: string | null;
  diagnostico_previo: string | null;
  sintomas: string[];
  detalhes: string | null;
  inicio_sintomas: string | null;
  dias: number;
  hospital: string | null;
  extras: string[];
  valor: number;
  cid: string | null;
  medico_nome: string | null;
  medico_crm: string | null;
  medico_uf: string | null;
  data_emissao: string | null;
  observacoes_admin: string | null;
  texto_corpo?: string | null;
  conferido?: boolean;
  pagamento_status?: string | null;
  modelo_id?: string | null;
  operador_codigo?: string | null;
  regiao?: string | null;

  conferido_em?: string | null;
  validado_em: string | null;
  created_at: string;
  updated_at: string;
};

export type ConsultaPublica = {
  codigo: string;
  valido: boolean;
  paciente_nome: string;
  dias: number;
  inicio_sintomas: string | null;
  data_emissao: string | null;
  medico_nome: string | null;
  medico_crm: string | null;
  cid: string | null;
};

export const STATUS_LABEL: Record<AtestadoStatus, string> = {
  pendente: "Pendente",
  validado: "Validado",
  recusado: "Recusado",
  cancelado: "Cancelado",
};

export function formatarData(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${d}/${m}/${y}`;
}

export function formatarDataHora(iso: string | null | undefined) {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function somarDias(iso: string, dias: number) {
  const base = new Date(`${iso.slice(0, 10)}T12:00:00`);
  base.setDate(base.getDate() + Math.max(0, dias - 1));
  return base.toISOString().slice(0, 10);
}

export function moeda(valor: number) {
  return `R$ ${valor.toFixed(2).replace(".", ",")}`;
}

export function porExtenso(dias: number) {
  const nomes = [
    "zero",
    "um",
    "dois",
    "três",
    "quatro",
    "cinco",
    "seis",
    "sete",
    "oito",
    "nove",
    "dez",
    "onze",
    "doze",
    "treze",
    "quatorze",
    "quinze",
    "dezesseis",
    "dezessete",
    "dezoito",
    "dezenove",
    "vinte",
    "vinte e um",
    "vinte e dois",
    "vinte e três",
    "vinte e quatro",
    "vinte e cinco",
    "vinte e seis",
    "vinte e sete",
    "vinte e oito",
    "vinte e nove",
    "trinta",
  ];
  return nomes[dias] ?? String(dias);
}
