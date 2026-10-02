import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { registrarJanela2fa } from "@/lib/pedir-2fa";

type Pedido = { titulo: string; resolver: (codigo: string | null) => void };

/** Janelinha que pede o código do autenticador antes de cada ação do painel. */
export function Janela2fa() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [codigo, setCodigo] = useState("");

  useEffect(() => {
    registrarJanela2fa((p) => {
      setCodigo("");
      setPedido(p);
    });
    return () => registrarJanela2fa(null);
  }, []);

  if (!pedido) return null;

  function fechar(valor: string | null) {
    pedido?.resolver(valor);
    setPedido(null);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/50 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.replace(/\D/g, "").length === 6) fechar(codigo.replace(/\D/g, ""));
        }}
        className="w-full max-w-sm rounded-2xl bg-background p-6 text-center shadow-xl"
      >
        <ShieldCheck className="mx-auto size-9 text-primary" />
        <h2 className="mt-3 text-lg font-bold">{pedido.titulo}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Digite o código de 6 dígitos do seu autenticador para continuar.
        </p>
        <input
          inputMode="numeric"
          autoFocus
          maxLength={6}
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className="mt-4 w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-lg tracking-[0.4em] outline-none focus:border-primary"
        />
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => fechar(null)}
            className="flex-1 rounded-full border border-border px-4 py-3 text-sm"
          >
            Cancelar
          </button>
          <button
            disabled={codigo.length !== 6}
            className="flex-1 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            Confirmar
          </button>
        </div>
      </form>
    </div>
  );
}
