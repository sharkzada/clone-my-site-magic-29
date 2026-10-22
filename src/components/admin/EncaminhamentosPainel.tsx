import { useCallback, useEffect, useState } from "react";
import { Copy, Eye, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  definirStatusEncaminhamento,
  listarEncaminhamentos,
} from "@/lib/encaminhamentos.functions";
import {
  rotuloStatusEncaminhamento,
  rotuloTipoDocumento,
  type Encaminhamento,
} from "@/lib/encaminhamento-tipos";
import { EditorDocumentoEncaminhamento } from "@/components/admin/EditorDocumentoEncaminhamento";
import { PreviaRelatorio } from "@/components/encaminhamento/PreviaRelatorio";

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

  function abrirPrevia(item: Encaminhamento, copiar = false) {
    setPrevia(item);
    setCopiarAoAbrir(copiar);
  }

  async function validarRapido(item: Encaminhamento) {
    setSalvando(true);
    try {
      await definirStatusEncaminhamento({ data: { id: item.id, status: "emitido" } });
      toast.success("Documento validado.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function revogarRapido(item: Encaminhamento) {
    setSalvando(true);
    try {
      await definirStatusEncaminhamento({ data: { id: item.id, status: "pendente" } });
      toast.success("Validação revogada.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (!itens) return <p className="p-6 text-sm text-muted-foreground">Carregando documentos…</p>;

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">Documentos editáveis</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Matriz do relatório CFM (mesmo layout do encaminhamento). O atestado automático no chat
          continua como está. Aqui a médica edita todos os textos; no Chat de atendimento também há
          a aba &quot;Editar documento&quot; do paciente da conversa.
        </p>

        <ul className="mt-4 divide-y divide-border">
          {itens.length === 0 && (
            <li className="py-8 text-center text-sm text-muted-foreground">Nenhum documento ainda.</li>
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
                  {!String(e.texto_declaracao ?? "").trim() && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      Aguardando texto
                    </span>
                  )}
                </div>
                <p className="font-semibold">{e.paciente_nome || "Sem nome"}</p>
                <p className="text-xs text-muted-foreground">
                  {rotuloTipoDocumento(e.tipo_documento)} ·{" "}
                  {new Date(e.created_at).toLocaleString("pt-BR")}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setSel(e)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
              >
                Editar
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
                  onClick={() => void validarRapido(e)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-deep disabled:opacity-50"
                >
                  <ShieldCheck className="size-3.5" /> Validar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void revogarRapido(e)}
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
          <EditorDocumentoEncaminhamento
            key={sel.id}
            inicial={sel}
            onSalvo={(d) => {
              setSel(d);
              carregar();
            }}
          />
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
              onEditarCampo={() => {
                setSel(previa);
                setPrevia(null);
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
