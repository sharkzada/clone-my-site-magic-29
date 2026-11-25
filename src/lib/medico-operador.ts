import { MEDICO_PADRAO } from "./encaminhamento-tipos";

export type MedicoDoc = {
  medico_nome: string;
  medico_crm: string;
  medico_uf: string;
};

/**
 * Médico fixo por e-mail de operador.
 * Só esses e-mails saem do padrão (Verônica); os demais continuam com MEDICO_PADRAO.
 */
const MEDICO_POR_EMAIL: Record<string, MedicoDoc> = {
  "estherteixeirafreitassilva@gmail.com": {
    medico_nome: "ABDALLA CHAFIC FELIPE",
    medico_crm: "127960",
    medico_uf: "SP",
  },
};

export function medicoPorEmailOperador(email?: string | null): MedicoDoc | null {
  const e = String(email ?? "")
    .trim()
    .toLowerCase();
  if (!e) return null;
  return MEDICO_POR_EMAIL[e] ?? null;
}

/** Médico do operador se houver mapeamento; senão o padrão do sistema. */
export function medicoParaOperadorOuPadrao(email?: string | null): MedicoDoc {
  return medicoPorEmailOperador(email) ?? {
    medico_nome: MEDICO_PADRAO.medico_nome,
    medico_crm: MEDICO_PADRAO.medico_crm,
    medico_uf: MEDICO_PADRAO.medico_uf,
  };
}
