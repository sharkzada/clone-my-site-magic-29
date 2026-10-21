import { useCallback, useEffect, useState } from "react";
import { Check, Copy, CreditCard, FileDown, Loader2 } from "lucide-react";
import { gerarPix, statusPagamento } from "@/lib/pagamentos.functions";
import { meuEncaminhamento } from "@/lib/encaminhamentos.functions";
import { RelatorioMedicoDocumento } from "@/components/encaminhamento/RelatorioMedicoDocumento";
import { baixarComoPdf } from "@/lib/pdf";
import type { Encaminhamento } from "@/lib/encaminhamento-tipos";

/**
 * Chat: libera a prévia com marca d'água na hora.
 * QR/código só valem depois do pagamento (webhook valida) ou validação manual no painel.
 */
export function EncaminhamentoPedidoCard({
  codigo,
  pago: pagoProp,
  validado: validadoProp,
  logado,
  onAtualizado,
}: {
  codigo: string;
  pago: boolean;
  validado: boolean;
  logado: boolean;
  onAtualizado: () => void;
}) {
  const [pago, setPago] = useState(pagoProp);
  const [validado, setValidado] = useState(validadoProp);
  const [doc, setDoc] = useState<Encaminhamento | null>(null);
  const [pix, setPix] = useState<{ qr: string | null; texto: string | null; valor: number } | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setPago(pagoProp);
    setValidado(validadoProp);
  }, [pagoProp, validadoProp]);

  const carregar = useCallback(async () => {
    if (!logado) return;
    try {
      const r = await meuEncaminhamento({ data: { codigo } });
      if (!r) return;
      if (r.pago && !pago) {
        setPago(true);
        onAtualizado();
      }
      if (r.validado && !validado) {
        setValidado(true);
        onAtualizado();
      }
      setDoc(r.campos);
    } catch {
      /* retry */
    }
  }, [codigo, logado, pago, validado, onAtualizado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (!logado || (pago && validado)) return;
    const id = setInterval(() => void carregar(), 4000);
    return () => clearInterval(id);
  }, [logado, pago, validado, carregar]);

  async function pagar() {
    setCarregando(true);
    setMsg("");
    try {
      const r = await gerarPix({ data: { codigo, origem: window.location.origin } });
      if (r.status === "pago") {
        setPago(true);
        setValidado(true);
        onAtualizado();
        setMsg("Pagamento já confirmado! Documento validado.");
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
          setValidado(true);
          setMsg("Pagamento confirmado! Documento validado e liberado.");
          onAtualizado();
        }
      });
    }, 3000);
    return () => clearInterval(id);
  }, [pix, pago, codigo, onAtualizado]);

  async function copiarPrevia() {
    if (!doc) return;
    const el = document.getElementById(`enc-previa-chat-${codigo}`);
    if (!el) return;
    try {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(el, { pixelRatio: 3, cacheBust: true, backgroundColor: "#ffffff" });
      if (!blob) throw new Error();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setMsg("Prévia copiada!");
    } catch {
      setMsg("Não foi possível copiar. Use baixar PDF.");
    }
  }

  const liberado = pago || validado;

  return (
    <div className="mr-6 space-y-2 rounded-2xl border border-primary/30 bg-background p-3 text-sm shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          {liberado
            ? "✅ Relatório validado"
            : "📄 Prévia do encaminhamento"}
        </p>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            liberado
              ? "bg-primary/15 text-primary"
              : "animate-pulse bg-yellow-500/15 text-yellow-600"
          }`}
        >
          {liberado ? "● Validado" : "● Prévia"}
        </span>
      </div>

      <p className="text-xs text-muted-foreground">
        {liberado
          ? "QR e código CFMP já valem na consulta pública."
          : "Você já pode ver a prévia (com marca d'água). O QR e o código só passam a constar no sistema depois do pagamento ou da validação do médico no painel."}
      </p>

      {!logado ? (
        <p className="text-xs text-muted-foreground">Entre na conta para ver a prévia e pagar.</p>
      ) : !doc ? (
        <p className="text-xs text-muted-foreground">Carregando…</p>
      ) : (
        <div
          id={`enc-previa-chat-${codigo}`}
          className="overflow-hidden rounded-lg border border-border"
        >
          <RelatorioMedicoDocumento dados={doc} marcaDagua={!liberado} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!liberado && (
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
        <button
          type="button"
          onClick={() => void copiarPrevia()}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
        >
          <Copy className="size-3.5" /> Copiar prévia
        </button>
        <button
          type="button"
          onClick={() => {
            const el = document.getElementById(`enc-previa-chat-${codigo}`);
            void baixarComoPdf(el, `relatorio-${codigo}.pdf`);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
        >
          <FileDown className="size-3.5" /> Baixar PDF
        </button>
      </div>

      {pix && !pago && (
        <div className="space-y-2 rounded-xl bg-muted p-3">
          <p className="text-xs font-semibold">
            Pix · R$ {pix.valor.toFixed(2).replace(".", ",")}
          </p>
          {pix.qr && <img src={pix.qr} alt="QR Pix" className="mx-auto size-40 rounded-lg bg-white p-2" />}
          {pix.texto && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(pix.texto!);
                setMsg("Pix copia e cola copiado!");
              }}
              className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-left text-[10px] break-all"
            >
              {pix.texto}
            </button>
          )}
          <p className="text-[11px] text-muted-foreground">
            Assim que o pagamento confirmar, o documento é validado e o QR/código passam a funcionar.
          </p>
        </div>
      )}

      {msg && (
        <p className="inline-flex items-center gap-1 text-xs text-primary">
          <Check className="size-3.5" /> {msg}
        </p>
      )}
    </div>
  );
}
