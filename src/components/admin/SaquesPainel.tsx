import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  atualizarSaque,
  listarSaques,
  pagarSaqueHubpay,
  sincronizarSaqueHubpay,
  type Saque,
} from "@/lib/clientes.functions";
import { TAXA_SAQUE_PIX, valorLiquidoSaque } from "@/lib/saque";

type SaqueAdmin = Saque & { cliente: string; user_id?: string; cliente_id?: string };

const brl = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

export function SaquesPainel() {
  const [itens, setItens] = useState<SaqueAdmin[] | null>(null);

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
      const r = await pagarSaqueHubpay({ data: { id } });
      const st = String((r as { statusHubpay?: string })?.statusHubpay ?? "");
      toast.success(
        st
          ? `Enviado à Hub Pay (status: ${st}). Confira o histórico lá; quando cair, marca pago sozinho.`
          : "Saque enviado pela Hub Pay. Assim que o Pix cair, fica como pago sozinho.",
      );
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setEnviando(null);
    }
  }

  async function sincronizar(id: string) {
    setEnviando(id);
    try {
      const r = await sincronizarSaqueHubpay({ data: { id } });
      toast.success(r.mensagem || "Status atualizado.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setEnviando(null);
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
                <span className="text-xs text-muted-foreground">
                  (Pix ~{brl(valorLiquidoSaque(s.valor))} após taxa {brl(TAXA_SAQUE_PIX)})
                </span>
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

              <div className="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground">
                <span>{s.cliente}</span>
                <span>
                  · {s.chave_tipo}: <strong className="text-foreground">{s.chave_pix}</strong> · Doc: {s.documento}
                </span>
              </div>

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

              {s.status === "processando" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    disabled={enviando === s.id}
                    onClick={() => void sincronizar(s.id)}
                    className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-gold-foreground disabled:opacity-60"
                  >
                    {enviando === s.id ? "Consultando…" : "🔄 Verificar na Hub Pay"}
                  </button>
                  <button
                    onClick={() => void marcar(s.id, "pago")}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    Pix já caiu — marcar pago
                  </button>
                  <button
                    onClick={() => void marcar(s.id, "recusado")}
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors"
                  >
                    ⚠️ Cancelar saque e estornar valor ao saldo
                  </button>
                </div>
              )}

              {s.status === "pago" && (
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
    </section>
  );
}
