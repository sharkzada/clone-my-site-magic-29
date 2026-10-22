import { useCallback, useEffect, useState } from "react";
import { Copy, Eye, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  definirStatusEncaminhamento,
  listarEncaminhamentos,
  salvarEncaminhamento,
} from "@/lib/encaminhamentos.functions";
import {
  TEXTO_DECLARACAO_PADRAO,
  rotuloStatusEncaminhamento,
  type Encaminhamento,
} from "@/lib/encaminhamento-tipos";
import { PreviaRelatorio } from "@/components/encaminhamento/PreviaRelatorio";
import { formatarCpf } from "@/lib/formato";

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
  { id: "endereco", rotulo: "Endereço (opcional — apague para ocultar)", chave: "endereco" },
  { id: "telefone", rotulo: "Telefone (opcional — apague para ocultar)", chave: "telefone" },
];

export function EncaminhamentosPainel() {
  const [itens, setItens] = useState<Encaminhamento[] | null>(null);
  const [sel, setSel] = useState<Encaminhamento | null>(null);
  const [previa, setPrevia] = useState<Encaminhamento | null>(null);
  const [copiarAoAbrir, setCopiarAoAbrir] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    listarEncaminhamentos()
      .then((d) => {
        setItens(d);
        setSel((atual) => {
          if (!atual) return atual;
          return d.find((x) => x.id === atual.id) ?? atual;
        });
        setPrevia((p) => {
          if (!p) return p;
          return d.find((x) => x.id === p.id) ?? p;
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

  function abrirPrevia(item: Encaminhamento, copiar = false) {
    setPrevia(item);
    setCopiarAoAbrir(copiar);
  }

  function aplicarStatusLocal(alvo: Encaminhamento, status: Encaminhamento["status"]) {
    const atualizado: Encaminhamento = {
      ...alvo,
      status,
      emitido_em: status === "emitido" ? new Date().toISOString() : null,
    };
    setSel((s) => (s?.id === alvo.id ? atualizado : s));
    setPrevia((p) => (p?.id === alvo.id ? atualizado : p));
    return atualizado;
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
      toast.success("Encaminhamento salvo.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  /** Validar = libera QR/código na consulta pública (igual atestado). */
  async function validar(item?: Encaminhamento) {
    const alvo = item ?? sel;
    if (!alvo) return;
    setSalvando(true);
    try {
      await salvarEncaminhamento({
        data: {
          id: alvo.id,
          pacienteNome: alvo.paciente_nome,
          pacienteSexo: alvo.paciente_sexo,
          pacienteCpf: alvo.paciente_cpf,
          dataEmissao: alvo.data_emissao,
          textoDeclaracao: alvo.texto_declaracao,
          medicoNome: alvo.medico_nome,
          medicoCrm: alvo.medico_crm,
          medicoUf: alvo.medico_uf,
          especialidade: alvo.especialidade,
          consultorio: alvo.consultorio,
          endereco: alvo.endereco,
          telefone: alvo.telefone,
        },
      });
      await definirStatusEncaminhamento({ data: { id: alvo.id, status: "emitido" } });
      aplicarStatusLocal(alvo, "emitido");
      toast.success("Documento validado. QR e código já constam na consulta pública.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function revogar(item?: Encaminhamento) {
    const alvo = item ?? sel;
    if (!alvo) return;
    setSalvando(true);
    try {
      await definirStatusEncaminhamento({ data: { id: alvo.id, status: "pendente" } });
      aplicarStatusLocal(alvo, "pendente");
      toast.success("Validação revogada. QR/código deixam de constar até validar de novo.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (!itens) return <p className="p-6 text-sm text-muted-foreground">Carregando encaminhamentos…</p>;

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">Encaminhamentos / Relatórios</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pedidos do chat vêm só com nome, sexo e CPF — a médica assume e edita todos os textos
          (declaração, médico, endereço…). Prévia/Pix o paciente recebe quando vocês liberarem.
          QR e código só após pagamento ou Validar aqui.
        </p>

        <ul className="mt-4 divide-y divide-border">
          {itens.length === 0 && (
            <li className="py-8 text-center text-sm text-muted-foreground">Nenhum encaminhamento ainda.</li>
          )}
          {itens.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 py-3">
              <button
                type="button"
                onClick={() => setSel(e)}
                className={`mr-auto min-w-0 flex-1 rounded-xl px-2 py-1 text-left ${
                  sel?.id === e.id ? "bg-primary/5" : "hover:bg-surface"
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
                    {rotuloStatusEncaminhamento(e.status)}
                  </span>
                  {e.pagamento_status === "pago" && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      Pago
                    </span>
                  )}
                </div>
                <p className="font-semibold">{e.paciente_nome || "Sem nome"}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(e.created_at).toLocaleString("pt-BR")}
                </p>
              </button>
              <button
                type="button"
                onClick={() => abrirPrevia(e, false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
              >
                <Eye className="size-3.5" /> Prévia
              </button>
              {e.status !== "emitido" && (
                <button
                  type="button"
                  onClick={() => abrirPrevia(e, true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  <Copy className="size-3.5" /> Copiar prévia
                </button>
              )}
              {e.status !== "emitido" ? (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void validar(e)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-deep disabled:opacity-50"
                >
                  <ShieldCheck className="size-3.5" /> Validar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void revogar(e)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  <X className="size-3.5" /> Revogar
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {sel && (
        <div className="rounded-2xl bg-background p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="mr-auto font-mono text-sm font-bold">Editar {sel.codigo}</h3>
            <button
              type="button"
              onClick={() => abrirPrevia(sel, false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
            >
              <Eye className="size-3.5" /> Abrir prévia
            </button>
            <a
              href={`/consulta-documento/${sel.codigo}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-primary underline"
            >
              Consulta pública
            </a>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {CAMPOS_FORM.map((c) => {
              const cru = sel[c.chave];
              let valor = cru == null ? "" : String(cru);
              if (c.chave === "data_emissao") valor = valor.slice(0, 10);
              if (c.chave === "paciente_cpf" && valor.length === 11) valor = formatarCpf(valor);
              return (
                <label key={c.id} className="block text-xs font-semibold">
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
            Declaração / texto do documento (médica edita conforme o caso)
            <textarea
              id="enc-texto_declaracao"
              value={sel.texto_declaracao}
              onChange={(e) => patch("texto_declaracao", e.target.value)}
              rows={8}
              placeholder="Escreva o texto do relatório, encaminhamento, receita, exame…"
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

          <div className="mt-3 flex flex-wrap gap-2">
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
            <button
              type="button"
              onClick={() => abrirPrevia(sel, true)}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep"
            >
              <Eye className="size-4" /> Prévia + copiar marca d&apos;água
            </button>
          </div>
        </div>
      )}

      {previa && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
          <div className="my-6 w-full max-w-2xl rounded-2xl bg-background p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold">Prévia · {previa.codigo}</h3>
              <button
                type="button"
                onClick={() => {
                  setPrevia(null);
                  setCopiarAoAbrir(false);
                }}
                className="rounded-full border border-border p-1.5"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>
            <PreviaRelatorio
              key={previa.id + String(copiarAoAbrir)}
              dados={previa}
              emitido={previa.status === "emitido"}
              copiarAoAbrir={copiarAoAbrir && previa.status !== "emitido"}
              onEditarCampo={(campo) => {
                setSel(previa);
                setTimeout(() => focarCampo(campo), 100);
              }}
              acoes={
                previa.status === "emitido" ? (
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => void revogar(previa)}
                    className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    <X className="size-4" /> Revogar validação
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => void validar(previa)}
                    className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep disabled:opacity-50"
                  >
                    <ShieldCheck className="size-4" /> Validar documento
                  </button>
                )
              }
            />
          </div>
        </div>
      )}
    </section>
  );
}
