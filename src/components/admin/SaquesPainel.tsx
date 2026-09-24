import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { atualizarSaque, listarSaques, type Saque } from "@/lib/clientes.functions";

type SaqueAdmin = Saque & { cliente: string };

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
    try {
      await atualizarSaque({ data: { id, status } });
      toast.success(status === "pago" ? "Saque marcado como pago." : "Saque recusado e valor estornado.");
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (!itens) return <p className="p-6 text-sm text-muted-foreground">Carregando saques…</p>;

  const pendentes = itens.filter((s) => s.status === "pendente");
  const outros = itens.filter((s) => s.status !== "pendente");

  return (
    <section className="mt-6 rounded-2xl bg-background p-5 shadow-sm">
      <h2 className="text-lg font-bold">Saques de indicações</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {pendentes.length} pendente(s). Pague pelo Pix informado e marque como pago; se recusar, o valor volta ao saldo do cliente.
      </p>
      {itens.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum saque solicitado ainda.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {[...pendentes, ...outros].map((s) => (
            <li key={s.id} className="rounded-xl border border-border p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-extrabold">{brl(s.valor)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  s.status === "pago"
                    ? "bg-primary/15 text-primary"
                    : s.status === "recusado"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-gold/20 text-gold-foreground"
                }`}>
                  {s.status === "pago" ? "Pago" : s.status === "recusado" ? "Recusado" : "Pendente"}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">
                {s.cliente} · {s.chave_tipo}: <span className="font-semibold text-foreground">{s.chave_pix}</span> · Doc: {s.documento}
              </p>
              {s.status === "pendente" && (
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => void marcar(s.id, "pago")}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    Marcar como pago
                  </button>
                  <button
                    onClick={() => void marcar(s.id, "recusado")}
                    className="rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive"
                  >
                    Recusar (estornar)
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
