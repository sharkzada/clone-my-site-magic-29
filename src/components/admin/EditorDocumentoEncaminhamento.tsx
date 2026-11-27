import { useState } from "react";
import { Eye, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  definirStatusEncaminhamento,
  salvarEncaminhamento,
} from "@/lib/encaminhamentos.functions";
import {
  TEXTO_DECLARACAO_PADRAO,
  TIPOS_DOCUMENTO,
  normalizarTipoDocumento,
  rotuloTipoDocumento,
  type Encaminhamento,
  type TipoDocumento,
} from "@/lib/encaminhamento-tipos";
import { HOSPITAIS } from "@/lib/hospitais";
import { PreviaRelatorio } from "@/components/encaminhamento/PreviaRelatorio";
import { formatarCpf } from "@/lib/formato";
import { CampoMedicoPorUf } from "@/components/CampoMedicoPorUf";

const CAMPOS_FORM: {
  id: string;
  rotulo: string;
  chave: keyof Encaminhamento;
  tipo?: string;
  placeholder?: string;
}[] = [
  { id: "data_emissao", rotulo: "Data de emissão", chave: "data_emissao", tipo: "date" },
  { id: "paciente_nome", rotulo: "Paciente", chave: "paciente_nome" },
  { id: "paciente_sexo", rotulo: "Sexo", chave: "paciente_sexo", placeholder: "F / M / N" },
  { id: "paciente_cpf", rotulo: "CPF do paciente", chave: "paciente_cpf" },
  { id: "medico_nome", rotulo: "Médico(a)", chave: "medico_nome" },
  { id: "medico_crm", rotulo: "CRM", chave: "medico_crm" },
  { id: "medico_uf", rotulo: "UF", chave: "medico_uf" },
  { id: "especialidade", rotulo: "Especialidade", chave: "especialidade" },
  { id: "consultorio", rotulo: "Consultório", chave: "consultorio" },
  {
    id: "endereco",
    rotulo: "Endereço do consultório (opcional — apague para ocultar)",
    chave: "endereco",
  },
  { id: "telefone", rotulo: "Telefone (opcional — apague para ocultar)", chave: "telefone" },
];

/** Editor + prévia do documento (matriz relatório CFM). Usado no painel e no chat de atendimento. */
export function EditorDocumentoEncaminhamento({
  inicial,
  compacto,
  onSalvo,
}: {
  inicial: Encaminhamento;
  /** Layout mais estreito (aba do chat). */
  compacto?: boolean;
  onSalvo?: (doc: Encaminhamento) => void;
}) {
  const [sel, setSel] = useState<Encaminhamento>(() => ({
    ...inicial,
    tipo_documento: normalizarTipoDocumento(inicial.tipo_documento),
  }));
  const [previaAberta, setPreviaAberta] = useState(!compacto);
  const [copiarAoAbrir, setCopiarAoAbrir] = useState(false);
  const [salvando, setSalvando] = useState(false);

  function focarCampo(campo: string) {
    const el = document.getElementById(`enc-edit-${campo}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus();
      el.select();
    }
  }

  function patch(chave: keyof Encaminhamento, valor: string) {
    if (chave === "paciente_cpf") {
      setSel({ ...sel, paciente_cpf: valor.replace(/\D/g, "").slice(0, 11) });
      return;
    }
    if (chave === "data_emissao") {
      setSel({ ...sel, data_emissao: valor || null });
      return;
    }
    setSel({ ...sel, [chave]: valor } as Encaminhamento);
  }

  async function persistirCampos() {
    await salvarEncaminhamento({
      data: {
        id: sel.id,
        pacienteNome: sel.paciente_nome,
        pacienteSexo: sel.paciente_sexo,
        pacienteCpf: sel.paciente_cpf,
        dataEmissao: sel.data_emissao,
        textoDeclaracao: sel.texto_declaracao,
        tipoDocumento: sel.tipo_documento,
        medicoNome: sel.medico_nome,
        medicoCrm: sel.medico_crm,
        medicoUf: sel.medico_uf,
        especialidade: sel.especialidade,
        consultorio: sel.consultorio,
        hospital: sel.hospital ?? "",
        endereco: sel.endereco,
        telefone: sel.telefone,
      },
    });
  }

  async function salvar() {
    setSalvando(true);
    try {
      await persistirCampos();
      toast.success("Documento salvo. Com texto preenchido, a prévia e o Pix aparecem no chat do paciente.");
      onSalvo?.(sel);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function validar() {
    setSalvando(true);
    try {
      await persistirCampos();
      await definirStatusEncaminhamento({ data: { id: sel.id, status: "emitido" } });
      const atualizado = { ...sel, status: "emitido" as const, emitido_em: new Date().toISOString() };
      setSel(atualizado);
      toast.success("Documento validado. QR e código liberados.");
      onSalvo?.(atualizado);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function revogar() {
    setSalvando(true);
    try {
      await definirStatusEncaminhamento({ data: { id: sel.id, status: "pendente" } });
      const atualizado = { ...sel, status: "pendente" as const, emitido_em: null };
      setSel(atualizado);
      toast.success("Validação revogada.");
      onSalvo?.(atualizado);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={compacto ? "space-y-3 p-3" : "space-y-4"}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-mono text-sm font-bold">{sel.codigo}</h3>
        <button
          type="button"
          onClick={() => {
            setPreviaAberta(true);
            setCopiarAoAbrir(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
        >
          <Eye className="size-3.5" /> Prévia
        </button>
        <button
          type="button"
          onClick={() => {
            setPreviaAberta(true);
            setCopiarAoAbrir(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          <Eye className="size-3.5" /> Copiar marca d&apos;água
        </button>
      </div>

      <label className="block text-xs font-semibold">
        Tipo do documento
        <select
          id="enc-edit-tipo_documento"
          value={normalizarTipoDocumento(sel.tipo_documento)}
          onChange={(e) =>
            setSel({ ...sel, tipo_documento: e.target.value as TipoDocumento })
          }
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        >
          {TIPOS_DOCUMENTO.map((t) => (
            <option key={t} value={t}>
              {rotuloTipoDocumento(t)}
            </option>
          ))}
        </select>
      </label>

      <div className={`grid gap-2 ${compacto ? "grid-cols-1" : "sm:grid-cols-2"}`}>
        {CAMPOS_FORM.map((c) => {
          if (c.chave === "medico_crm" || c.chave === "medico_uf") return null;
          if (c.chave === "medico_nome") {
            return (
              <CampoMedicoPorUf
                key="medico-por-uf"
                medicoNome={sel.medico_nome}
                medicoCrm={sel.medico_crm}
                medicoUf={sel.medico_uf}
                onChange={(v) =>
                  setSel({
                    ...sel,
                    medico_nome: v.medico_nome,
                    medico_crm: v.medico_crm,
                    medico_uf: v.medico_uf,
                  })
                }
              />
            );
          }
          const cru = sel[c.chave];
          let valor = cru == null ? "" : String(cru);
          if (c.chave === "data_emissao") valor = valor.slice(0, 10);
          if (c.chave === "paciente_cpf" && valor.length === 11) valor = formatarCpf(valor);
          return (
            <label key={c.id} className="block text-xs font-semibold">
              {c.rotulo}
              <input
                id={`enc-edit-${c.id}`}
                type={c.tipo ?? "text"}
                value={valor}
                placeholder={c.placeholder}
                onChange={(e) => patch(c.chave, e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-surface/60 p-3">
        <p className="text-xs font-semibold">Logo de fundo (hospital)</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Aparece clarinha no documento final e na consulta pública — igual ao atestado.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSel({ ...sel, hospital: "" })}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
              !sel.hospital ? "border-primary ring-2 ring-primary/30" : "border-border"
            }`}
          >
            Sem logo
          </button>
          {HOSPITAIS.map((h) => (
            <button
              key={h.nome}
              type="button"
              title={h.nome}
              onClick={() => setSel({ ...sel, hospital: h.nome })}
              className={`rounded-lg border bg-white p-1 ${
                sel.hospital === h.nome ? "border-primary ring-2 ring-primary/30" : "border-border"
              }`}
            >
              <img src={h.logo} alt={h.rotulo} className="h-8 w-auto max-w-[72px] object-contain" />
            </button>
          ))}
        </div>
      </div>

      <label className="block text-xs font-semibold">
        Texto do documento (editável — relatório, encaminhamento, receita, exame…)
        <textarea
          id="enc-edit-texto_declaracao"
          value={sel.texto_declaracao}
          onChange={(e) => patch("texto_declaracao", e.target.value)}
          rows={compacto ? 10 : 8}
          placeholder="Escreva o texto conforme o caso do paciente…"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <button
          type="button"
          className="mt-1 text-[11px] font-semibold text-primary underline"
          onClick={() => patch("texto_declaracao", TEXTO_DECLARACAO_PADRAO)}
        >
          Inserir modelo de relatório psiquiátrico
        </button>
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={salvando}
          onClick={() => void salvar()}
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          Salvar
        </button>
        {sel.status !== "emitido" ? (
          <button
            type="button"
            disabled={salvando}
            onClick={() => void validar()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <ShieldCheck className="size-4" /> Validar documento
          </button>
        ) : (
          <button
            type="button"
            disabled={salvando}
            onClick={() => void revogar()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <X className="size-4" /> Revogar validação
          </button>
        )}
      </div>

      {previaAberta && (
        <div
          className={
            compacto
              ? "rounded-xl border border-border bg-surface p-3"
              : "fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4"
          }
        >
          <div className={compacto ? "" : "my-6 w-full max-w-2xl rounded-2xl bg-background p-6 shadow-lg"}>
            {!compacto && (
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold">Prévia · {sel.codigo}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setPreviaAberta(false);
                    setCopiarAoAbrir(false);
                  }}
                  className="rounded-full border border-border p-1.5"
                  aria-label="Fechar"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}
            <PreviaRelatorio
              key={sel.id + String(copiarAoAbrir) + sel.texto_declaracao.slice(0, 20)}
              dados={sel}
              emitido={sel.status === "emitido"}
              copiarAoAbrir={copiarAoAbrir && sel.status !== "emitido"}
              onEditarCampo={(campo) => {
                setTimeout(() => focarCampo(campo), 100);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
