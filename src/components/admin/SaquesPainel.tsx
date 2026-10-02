import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  atualizarSaque,
  listarSaques,
  pagarSaqueHubpay,
  adicionarSaldoCliente, // Função que envia o crédito + 2FA para o backend
  type Saque,
} from "@/lib/clientes.functions";

type SaqueAdmin = Saque & { cliente: string; user_id?: string; cliente_id?: string };

const brl = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

export function SaquesPainel() {
  const [itens, setItens] = useState<SaqueAdmin[] | null>(null);

  // Estados do Modal de Adicionar Saldo com 2FA
  const [modalAfiliado, setModalAfiliado] = useState<SaqueAdmin | null>(null);
  const [valorAdicionar, setValorAdicionar] = useState("");
  const [codigo2FA, setCodigo2FA] = useState("");
  const [enviandoSaldo, setEnviandoSaldo] = useState(false);

  const carregar = useCallback(() => {
    listarSaques()
      .then((d) => setItens(d as SaqueAdmin[]))
      .catch((e: Error) => toast.error(e.message));
  }, []);

  useEffect(carregar, [carregar]);

  async function marcar(id: string, status: "pago" | "recusado") {
    if (status === "recusado") {
      const confirmou = window.confirm(
        "Tem certeza que deseja cancelar e estornar este saque?\n\nO valor voltará automaticamente para o saldo do cliente.",
      );
      if (!confirmou) return;
    }

    try {
      await atualizarSaque({ data: { id, status } });
      toast.success(status === "pago" ? "Saque marcado como pago." : "Saque cancelado e valor estornado.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const [enviando, setEnviando] = useState<string | null>(null);
  async function pagarAuto(id: string) {
    setEnviando(id);
    try {
      await pagarSaqueHubpay({ data: { id } });
      toast.success("Saque enviado pela Hub Pay. Assim que o Pix cair, fica como pago sozinho.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setEnviando(null);
    }
  }

  // Função para confirmar adição de saldo com 2FA
  async function handleConfirmarAdicionarSaldo(e: React.FormEvent) {
    e.preventDefault();

    const valNum = Number(valorAdicionar.replace(/\./g, "").replace(",", "."));
    if (!valNum || valNum <= 0) {
      toast.error("Informe um valor válido maior que R$ 0,00.");
      return;
    }

    if (!codigo2FA || codigo2FA.length < 6) {
      toast.error("Informe o código de 6 dígitos do seu autenticador (2FA).");
      return;
    }

    if (!modalAfiliado) return;

    setEnviandoSaldo(true);
    try {
      await adicionarSaldoCliente({
        data: {
          cliente_id: modalAfiliado.cliente_id || modalAfiliado.user_id,
          valor: valNum,
          codigo2FA: codigo2FA.trim(),
        },
      });

      toast.success(`R$ ${valNum.toFixed(2).replace(".", ",")} adicionados ao saldo de ${modalAfiliado.cliente}!`);
      setModalAfiliado(null);
      setValorAdicionar("");
      setCodigo2FA("");
      carregar();
    } catch (e) {
      toast.error((e as Error).message || "Falha ao adicionar saldo. Verifique o código 2FA.");
    } finally {
      setEnviandoSaldo(false);
    }
  }

  if (!itens) return <p className="p-6 text-sm text-muted-foreground">Carregando saques…</p>;

  const pendentes = itens.filter((s) => s.status === "pendente" || s.status === "processando");
  const outros = itens.filter((s) => s.status !== "pendente" && s.status !== "processando");

  return (
    <section className="mt-6 rounded-2xl bg-background p-5 shadow-sm relative">
      <h2 className="text-lg font-bold">Saques de indicações</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {pendentes.length} pendente(s). Toque em "Pagar via Hub Pay" para enviar o Pix automático; se recusar ou
        cancelar, o valor volta ao saldo do cliente.
      </p>

      {itens.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum saque solicitado ainda.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {[...pendentes, ...outros].map((s) => (
            <li key={s.id} className="rounded-xl border border-border p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-extrabold">{brl(s.valor)}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    s.status === "pago"
                      ? "bg-primary/15 text-primary"
                      : s.status === "recusado"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-gold/20 text-gold-foreground"
                  }`}
                >
                  {s.status === "pago"
                    ? "Pago"
                    : s.status === "recusado"
                      ? "Recusado / Estornado"
                      : s.status === "processando"
                        ? "Enviando Pix…"
                        : "Pendente"}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString("pt-BR")}
                </span>
              </div>

              {/* Linha com Nome do Cliente + Botão de Adicionar Saldo */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground">
                <span>{s.cliente}</span>

                {/* BOTÃO ADICIONAR SALDO */}
                <button
                  type="button"
                  onClick={() => {
                    setModalAfiliado(s);
                    setValorAdicionar("");
                    setCodigo2FA("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary hover:bg-primary/20 transition-colors"
                  title="Creditar saldo manualmente na conta deste afiliado"
                >
                  ➕ Adicionar Saldo
                </button>

                <span>
                  · {s.chave_tipo}: <strong className="text-foreground">{s.chave_pix}</strong> · Doc: {s.documento}
                </span>
              </div>

              {/* Botões do saque pendente */}
              {s.status === "pendente" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    disabled={enviando === s.id}
                    onClick={() => void pagarAuto(s.id)}
                    className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-gold-foreground disabled:opacity-60"
                  >
                    {enviando === s.id ? "Enviando…" : "⚡ Pagar via Hub Pay"}
                  </button>
                  <button
                    onClick={() => void marcar(s.id, "pago")}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    Já paguei manualmente
                  </button>
                  <button
                    onClick={() => void marcar(s.id, "recusado")}
                    className="rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive"
                  >
                    Recusar (estornar)
                  </button>
                </div>
              )}

              {/* Botão de estorno para saques concluídos ou em processamento */}
              {(s.status === "pago" || s.status === "processando") && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => void marcar(s.id, "recusado")}
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors"
                  >
                    ⚠️ Cancelar saque e estornar valor ao saldo
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* MODAL DE ADICIONAR SALDO COM 2FA */}
      {modalAfiliado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl border border-border">
            <h3 className="text-lg font-bold">Adicionar Saldo</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Afiliado: <strong className="text-foreground">{modalAfiliado.cliente}</strong>
            </p>

            <form onSubmit={handleConfirmarAdicionarSaldo} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground">Valor a ser creditado (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={valorAdicionar}
                  onChange={(e) => setValorAdicionar(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground">
                  🔐 Autenticador (2FA - 6 Dígitos)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000 000"
                  value={codigo2FA}
                  onChange={(e) => setCodigo2FA(e.target.value.replace(/\D/g, ""))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-center text-lg tracking-widest font-mono outline-none focus:border-primary"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAfiliado(null)}
                  className="w-1/2 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-surface"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviandoSaldo}
                  className="w-1/2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                >
                  {enviandoSaldo ? "Adicionando..." : "Confirmar e Creditar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
