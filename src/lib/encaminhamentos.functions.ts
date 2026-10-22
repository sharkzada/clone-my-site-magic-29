import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirEquipe } from "./atestados.server";
import {
  CODIGO_ENCAMINHAMENTO_DEMO,
  encaminhamentoDemo,
  gerarCodigoEncaminhamento,
  MEDICO_PADRAO,
  TEXTO_DECLARACAO_PADRAO,
  TIPO_DOCUMENTO_PADRAO,
  VALOR_ENCAMINHAMENTO_PADRAO,
  normalizarTipoDocumento,
  type Encaminhamento,
} from "./encaminhamento-tipos";

function limpar(v: unknown, max = 500) {
  return String(v ?? "")
    .trim()
    .slice(0, max);
}

function hojeIso() {
  return new Date().toISOString().slice(0, 10);
}

function comTipoNormalizado(row: Encaminhamento | null | undefined): Encaminhamento | null {
  if (!row) return null;
  return { ...row, tipo_documento: normalizarTipoDocumento(row.tipo_documento) };
}

/** Cria pedido de encaminhamento (chat ou painel). */
export const criarEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      pacienteNome?: string;
      pacienteSexo?: string;
      pacienteCpf?: string;
      textoDeclaracao?: string;
      conversaId?: string | null;
    }) => ({
      pacienteNome: limpar(input?.pacienteNome, 120),
      pacienteSexo: limpar(input?.pacienteSexo, 20),
      pacienteCpf: limpar(input?.pacienteCpf, 14).replace(/\D/g, ""),
      // Vazio = médico preenche depois (chat só coleta dados do paciente).
      textoDeclaracao: limpar(input?.textoDeclaracao, 4000),
      conversaId: input?.conversaId ? limpar(input.conversaId, 40) : null,
    }),
  )
  .handler(async (): Promise<Encaminhamento> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Lista para a equipe. */
export const listarEncaminhamentos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<Encaminhamento[]> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Documento ligado à conversa (aba Documento no chat de atendimento). */
export const encaminhamentoDaConversa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string }) => ({
    conversaId: limpar(input?.conversaId, 40),
  }))
  .handler(async (): Promise<Encaminhamento | null> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Salva campos editáveis (equipe) — sem 2FA: operador/médico valida livre. */
export const salvarEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      pacienteNome?: string;
      pacienteSexo?: string;
      pacienteCpf?: string;
      dataEmissao?: string | null;
      textoDeclaracao?: string;
      tipoDocumento?: string;
      medicoNome?: string;
      medicoCrm?: string;
      medicoUf?: string;
      especialidade?: string;
      consultorio?: string;
      endereco?: string;
      telefone?: string;
      status?: string;
    }) => ({
      id: limpar(input?.id, 40),
      pacienteNome: input.pacienteNome !== undefined ? limpar(input.pacienteNome, 120) : undefined,
      pacienteSexo: input.pacienteSexo !== undefined ? limpar(input.pacienteSexo, 20) : undefined,
      pacienteCpf:
        input.pacienteCpf !== undefined ? limpar(input.pacienteCpf, 14).replace(/\D/g, "") : undefined,
      dataEmissao: input.dataEmissao !== undefined ? limpar(input.dataEmissao, 10) || null : undefined,
      textoDeclaracao:
        input.textoDeclaracao !== undefined ? limpar(input.textoDeclaracao, 4000) : undefined,
      tipoDocumento: input.tipoDocumento !== undefined ? limpar(input.tipoDocumento, 80) : undefined,
      medicoNome: input.medicoNome !== undefined ? limpar(input.medicoNome, 120) : undefined,
      medicoCrm: input.medicoCrm !== undefined ? limpar(input.medicoCrm, 40) : undefined,
      medicoUf: input.medicoUf !== undefined ? limpar(input.medicoUf, 2) : undefined,
      especialidade: input.especialidade !== undefined ? limpar(input.especialidade, 120) : undefined,
      consultorio: input.consultorio !== undefined ? limpar(input.consultorio, 120) : undefined,
      endereco: input.endereco !== undefined ? limpar(input.endereco, 240) : undefined,
      telefone: input.telefone !== undefined ? limpar(input.telefone, 40) : undefined,
      status: input.status !== undefined ? limpar(input.status, 20) : undefined,
    }),
  )
  .handler(async (): Promise<{ ok: boolean }> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Consulta pública por código CFMP (só emitidos). */
export const consultarEncaminhamento = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: limpar(input?.codigo, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async (): Promise<(Encaminhamento & { encontrado: true; emitido: true }) | null> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/**
 * Valida (libera QR/código na consulta) ou revoga — livre para operador/médico (sem autenticador).
 * status "emitido" = validado publicamente.
 */
export const definirStatusEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: string }) => ({
    id: limpar(input?.id, 40),
    status: limpar(input?.status, 20),
  }))
  .handler(async (): Promise<{ ok: boolean }> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Atalho: validar documento (libera QR/código) — sem autenticador. */
export const emitirEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: limpar(input?.id, 40) }))
  .handler(async (): Promise<{ ok: boolean }> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });

/** Busca encaminhamento do cliente (chat / conta) — prévia sempre; original se pago ou validado. */
export const meuEncaminhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({
    codigo: limpar(input?.codigo, 40).toUpperCase().replace(/\s+/g, ""),
  }))
  .handler(async (): Promise<{ campos: Encaminhamento; pago: boolean; validado: boolean } | null> => {
    throw new Error("Recurso de documentos indisponível neste ambiente.");
  });
