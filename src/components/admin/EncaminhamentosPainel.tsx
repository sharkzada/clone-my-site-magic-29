import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  emitirEncaminhamento,
  listarEncaminhamentos,
  salvarEncaminhamento,
} from "@/lib/encaminhamentos.functions";
import { TEXTO_DECLARACAO_PADRAO, type Encaminhamento } from "@/lib/encaminhamento-tipos";
import { RelatorioMedicoDocumento } from "@/components/encaminhamento/RelatorioMedicoDocumento";
import { formatarCpf } from "@/lib/formato";
import { baixarComoPdf } from "@/lib/pdf";

export function EncaminhamentosPainel() {
  const [itens, setItens] = useState<Encaminhamento[] | null>(null);
  const [sel, setSel] = useState<Encaminhamento | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    listarEncaminhamentos()
      .then((d) => setItens(d))
      .catch((e: Error) => toast.error(e.message));
  }, []);

  useEffect(carregar, [carregar]);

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
      toast.success("Documento emitido. Já pode ser consultado pelo código.");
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
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">Encaminhamentos / Relatórios</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Edite data, paciente, sexo, CPF e o texto da declaração. Depois emita para liberar a consulta pública.
        </p>
        <ul className="mt-4 max-h-[70vh] space-y-2 overflow-y-auto">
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
                    {e.status}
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

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        {!sel ? (
          <p className="text-sm text-muted-foreground">Selecione um encaminhamento à esquerda.</p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-auto font-mono text-sm font-bold">{sel.codigo}</h3>
              <a
                href={`/consulta-documento/${sel.codigo}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-primary underline"
              >
                Abrir consulta
              </a>
            </div>

            <Campo
              rotulo="Data de emissão"
              tipo="date"
              valor={sel.data_emissao?.slice(0, 10) ?? ""}
              onChange={(v) => setSel({ ...sel, data_emissao: v || null })}
            />
            <Campo
              rotulo="Paciente"
              valor={sel.paciente_nome}
              onChange={(v) => setSel({ ...sel, paciente_nome: v })}
            />
            <Campo
              rotulo="Sexo"
              valor={sel.paciente_sexo}
              onChange={(v) => setSel({ ...sel, paciente_sexo: v })}
              placeholder="F / M / N"
            />
            <Campo
              rotulo="CPF do paciente"
              valor={sel.paciente_cpf.length === 11 ? formatarCpf(sel.paciente_cpf) : sel.paciente_cpf}
              onChange={(v) => setSel({ ...sel, paciente_cpf: v.replace(/\D/g, "").slice(0, 11) })}
            />
            <label className="block text-xs font-semibold">
              Declaração (editável por paciente)
              <textarea
                value={sel.texto_declaracao}
                onChange={(e) => setSel({ ...sel, texto_declaracao: e.target.value })}
                rows={6}
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>
            <Campo
              rotulo="Médico(a)"
              valor={sel.medico_nome}
              onChange={(v) => setSel({ ...sel, medico_nome: v })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Campo rotulo="CRM" valor={sel.medico_crm} onChange={(v) => setSel({ ...sel, medico_crm: v })} />
              <Campo rotulo="UF" valor={sel.medico_uf} onChange={(v) => setSel({ ...sel, medico_uf: v })} />
            </div>
            <Campo
              rotulo="Especialidade"
              valor={sel.especialidade}
              onChange={(v) => setSel({ ...sel, especialidade: v })}
            />
            <Campo
              rotulo="Endereço"
              valor={sel.endereco}
              onChange={(v) => setSel({ ...sel, endereco: v })}
            />
            <Campo
              rotulo="Telefone"
              valor={sel.telefone}
              onChange={(v) => setSel({ ...sel, telefone: v })}
            />

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={salvando}
                onClick={() => void salvar()}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                Salvar
              </button>
              {sel.status !== "emitido" && (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void emitir()}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Emitir documento
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById("previa-encaminhamento");
                  void baixarComoPdf(el, `relatorio-${sel.codigo}.pdf`);
                }}
                className="rounded-lg bg-gold px-3 py-2 text-xs font-bold text-gold-foreground"
              >
                Baixar PDF
              </button>
            </div>

            <div id="previa-encaminhamento" className="mx-auto max-w-sm overflow-hidden rounded-xl ring-1 ring-border">
              <RelatorioMedicoDocumento dados={sel} marcaDagua={sel.status !== "emitido"} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Campo({
  rotulo,
  valor,
  onChange,
  tipo = "text",
  placeholder,
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  placeholder?: string;
}) {
  return (
    <label className="block text-xs font-semibold">
      {rotulo}
      <input
        type={tipo}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
      />
    </label>
  );
}
