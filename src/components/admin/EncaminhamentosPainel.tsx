import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  emitirEncaminhamento,
  listarEncaminhamentos,
  salvarEncaminhamento,
} from "@/lib/encaminhamentos.functions";
import { TEXTO_DECLARACAO_PADRAO, type Encaminhamento } from "@/lib/encaminhamento-tipos";
import { PreviaRelatorio } from "@/components/encaminhamento/PreviaRelatorio";
import { formatarCpf } from "@/lib/formato";

const CAMPOS_FORM: { id: string; rotulo: string; chave: keyof Encaminhamento; tipo?: string; placeholder?: string }[] = [
  { id: "data_emissao", rotulo: "Data de emissão", chave: "data_emissao", tipo: "date" },
  { id: "paciente_nome", rotulo: "Paciente", chave: "paciente_nome" },
  { id: "paciente_sexo", rotulo: "Sexo", chave: "paciente_sexo", placeholder: "F / M / N" },
  { id: "paciente_cpf", rotulo: "CPF do paciente", chave: "paciente_cpf" },
  { id: "medico_nome", rotulo: "Médico(a)", chave: "medico_nome" },
  { id: "medico_crm", rotulo: "CRM", chave: "medico_crm" },
  { id: "medico_uf", rotulo: "UF", chave: "medico_uf" },
  { id: "especialidade", rotulo: "Especialidade", chave: "especialidade" },
  { id: "consultorio", rotulo: "Consultório", chave: "consultorio" },
  { id: "endereco", rotulo: "Endereço", chave: "endereco" },
  { id: "telefone", rotulo: "Telefone", chave: "telefone" },
];

export function EncaminhamentosPainel() {
  const [itens, setItens] = useState<Encaminhamento[] | null>(null);
  const [sel, setSel] = useState<Encaminhamento | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    listarEncaminhamentos()
      .then((d) => {
        setItens(d);
        setSel((atual) => {
          if (!atual) return atual;
          return d.find((x) => x.id === atual.id) ?? atual;
        });
      })
      .catch((e: Error) => toast.error(e.message));
  }, []);

  useEffect(carregar, [carregar]);

  function focarCampo(campo: string) {
    const el = document.getElementById(`enc-${campo}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus();
      el.select();
    }
  }

  function patch(chave: keyof Encaminhamento, valor: string) {
    if (!sel) return;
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

  async function salvar() {
    if (!sel) return;
    setSalvando(true);
    try {
      await salvarEncaminhamento({
        data: {
          id: sel.id,
          pacienteNome: sel.paciente_nome,
          pacienteSexo: sel.paciente_sexo,
          pacienteCpf: sel.paciente_cpf,
          dataEmissao: sel.data_emissao,
          textoDeclaracao: sel.texto_declaracao || TEXTO_DECLARACAO_PADRAO,
          medicoNome: sel.medico_nome,
          medicoCrm: sel.medico_crm,
          medicoUf: sel.medico_uf,
          especialidade: sel.especialidade,
          consultorio: sel.consultorio,
          endereco: sel.endereco,
          telefone: sel.telefone,
        },
      });
      toast.success("Encaminhamento salvo.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function emitir() {
    if (!sel) return;
    setSalvando(true);
    try {
      await salvarEncaminhamento({
        data: {
          id: sel.id,
          pacienteNome: sel.paciente_nome,
          pacienteSexo: sel.paciente_sexo,
          pacienteCpf: sel.paciente_cpf,
          dataEmissao: sel.data_emissao,
          textoDeclaracao: sel.texto_declaracao,
          medicoNome: sel.medico_nome,
          medicoCrm: sel.medico_crm,
          medicoUf: sel.medico_uf,
          especialidade: sel.especialidade,
          consultorio: sel.consultorio,
          endereco: sel.endereco,
          telefone: sel.telefone,
        },
      });
      await emitirEncaminhamento({ data: { id: sel.id } });
      toast.success("Documento emitido. Já pode ser consultado pelo código / QR.");
      setSel({ ...sel, status: "emitido", emitido_em: new Date().toISOString() });
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (!itens) return <p className="p-6 text-sm text-muted-foreground">Carregando encaminhamentos…</p>;

  return (
    <section className="mt-6 grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-2xl bg-background p-5 shadow-sm">
          <h2 className="text-lg font-bold">Encaminhamentos / Relatórios</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Mesmo sistema dos atestados: edite no formulário ou clique no documento, salve e emita para liberar a
            consulta pública (QR + código CFMP).
          </p>
          <ul className="mt-4 max-h-[40vh] space-y-2 overflow-y-auto">
            {itens.length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhum encaminhamento ainda.</li>
            )}
            {itens.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setSel(e)}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                    sel?.id === e.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold">{e.codigo}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        e.status === "emitido"
                          ? "bg-primary/15 text-primary"
                          : e.status === "cancelado"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-gold/20 text-gold-foreground"
                      }`}
                    >
                      {e.status === "emitido" ? "emitido" : e.status === "cancelado" ? "cancelado" : "pendente"}
                    </span>
                  </div>
                  <p className="mt-0.5 font-semibold">{e.paciente_nome || "Sem nome"}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString("pt-BR")}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {sel && (
          <div className="rounded-2xl bg-background p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="mr-auto font-mono text-sm font-bold">{sel.codigo}</h3>
              <a
                href={`/consulta-documento/${sel.codigo}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-primary underline"
              >
                Abrir consulta pública
              </a>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {CAMPOS_FORM.map((c) => {
                const cru = sel[c.chave];
                let valor = cru == null ? "" : String(cru);
                if (c.chave === "data_emissao") valor = valor.slice(0, 10);
                if (c.chave === "paciente_cpf" && valor.length === 11) valor = formatarCpf(valor);
                return (
                  <label key={c.id} className="block text-xs font-semibold sm:[&:nth-child(4)]:col-span-2">
                    {c.rotulo}
                    <input
                      id={`enc-${c.id}`}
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

            <label className="mt-2 block text-xs font-semibold">
              Declaração (editável por paciente)
              <textarea
                id="enc-texto_declaracao"
                value={sel.texto_declaracao}
                onChange={(e) => patch("texto_declaracao", e.target.value)}
                rows={6}
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={salvando}
                onClick={() => void salvar()}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Salvar
              </button>
              {sel.status !== "emitido" && (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void emitir()}
                  className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Emitir documento
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        {!sel ? (
          <p className="text-sm text-muted-foreground">Selecione um encaminhamento à esquerda.</p>
        ) : (
          <PreviaRelatorio
            dados={sel}
            emitido={sel.status === "emitido"}
            onEditarCampo={focarCampo}
          />
        )}
      </div>
    </section>
  );
}
