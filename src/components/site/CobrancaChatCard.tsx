import { useEffect, useState } from "react";
import { Check, CreditCard, Loader2, X } from "lucide-react";
import { gerarPix, statusPagamento } from "@/lib/pagamentos.functions";

/** Card + modal Pix para cobrança avulsa criada pelo médico no chat. */
export function CobrancaChatCard({
  codigo,
  valor,
  descricao,
  pago: pagoProp,
  logado,
  onAtualizado,
}: {
  codigo: string;
  valor: number;
  descricao: string;
  pago: boolean;
  logado: boolean;
  onAtualizado: () => void;
}) {
  const [pago, setPago] = useState(pagoProp);
  const [modal, setModal] = useState(false);
  const [pix, setPix] = useState<{ qr: string | null; texto: string | null; valor: number } | null>(
    null,
  );
  const [carregando, setCarregando] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => setPago(pagoProp), [pagoProp]);

  async function pagar() {
    if (!logado) {
      setMsg("Entre na conta para pagar.");
      return;
    }
    setCarregando(true);
    setMsg("");
    setModal(true);
    try {
      const r = await gerarPix({ data: { codigo, origem: window.location.origin } });
      if (r.status === "pago") {
        setPago(true);
        setModal(false);
        onAtualizado();
        setMsg("Pagamento já confirmado!");
        return;
      }
      setPix({ qr: r.qrCode, texto: r.qrCodeText, valor: r.valor });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não foi possível gerar o Pix.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    if (!pix || pago) return;
    const id = setInterval(() => {
      void statusPagamento({ data: { codigo } }).then((r) => {
        if (r.status === "pago") {
          setPago(true);
          setModal(false);
          setMsg("Pagamento confirmado!");
          onAtualizado();
        }
      });
    }, 3000);
    return () => clearInterval(id);
  }, [pix, pago, codigo, onAtualizado]);

  const valorFmt = Number(valor).toFixed(2).replace(".", ",");

  return (
    <>
      <div className="mr-6 space-y-2 rounded-2xl border border-primary/30 bg-background p-3 text-sm shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">{pago ? "✅ Pagamento confirmado" : "💳 Cobrança do médico"}</p>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              pago ? "bg-primary/15 text-primary" : "animate-pulse bg-yellow-500/15 text-yellow-600"
            }`}
          >
            {pago ? "● Pago" : "● Aguardando"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {descricao} · <span className="font-semibold text-foreground">R$ {valorFmt}</span>
        </p>
        {!pago && (
          <button
            type="button"
            disabled={carregando}
            onClick={() => void pagar()}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {carregando ? <Loader2 className="size-3.5 animate-spin" /> : <CreditCard className="size-3.5" />}
            Pagar agora
          </button>
        )}
        {msg && (
          <p className="inline-flex items-center gap-1 text-xs text-primary">
            <Check className="size-3.5" /> {msg}
          </p>
        )}
      </div>

      {modal && !pago && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/50 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-background p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">Pagamento Pix</h3>
              <button
                type="button"
                onClick={() => setModal(false)}
                className="rounded-full border border-border p-1.5"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              {descricao} · <strong className="text-foreground">R$ {valorFmt}</strong>
            </p>
            {carregando && !pix && (
              <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Gerando Pix…
              </p>
            )}
            {pix && (
              <div className="mt-4 space-y-3">
                {pix.qr && (
                  <img
                    src={pix.qr}
                    alt="QR Pix"
                    className="mx-auto size-48 rounded-xl border border-border bg-white p-2"
                  />
                )}
                {pix.texto && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(pix.texto!);
                      setMsg("Pix copia e cola copiado!");
                    }}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-left text-[11px] break-all"
                  >
                    {pix.texto}
                  </button>
                )}
                <p className="text-center text-[11px] text-muted-foreground">
                  Escaneie o QR ou copie o código. Confirmamos o pagamento automaticamente.
                </p>
              </div>
            )}
            {msg && !pix && <p className="mt-3 text-sm text-destructive">{msg}</p>}
          </div>
        </div>
      )}
    </>
  );
}
