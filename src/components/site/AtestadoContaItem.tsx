import { useEffect, useRef, useState } from "react";
import { Check, Copy, CreditCard, Eye, Loader2, QrCode, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { gerarPix, statusPagamento } from "@/lib/pagamentos.functions";
import { meuAtestado } from "@/lib/clientes.functions";
import { aplicarCupomPedido, descontoPercentualConta } from "@/lib/cupons.functions";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import type { DadosAtestado } from "@/components/atestado/AtestadoDocumento";
import type { ModeloAtestado } from "@/lib/modelos";
import { lerCorPapel } from "@/lib/cor-receita";

type Pix = { qrCode: string | null; qrCodeText: string | null; valor: number };

/** Pago no Pix OU já validado pelo admin/médico → Ver / baixar PDF. */
export function documentoLiberado(pagamentoStatus?: string | null, status?: string | null) {
  return pagamentoStatus === "pago" || status === "validado";
}

export function AtestadoAcoes({
  codigo,
  pago,
  status,
  onPago,
}: {
  codigo: string;
  pago: boolean;
  /** Se o pai já sabe que está validado, libera na hora sem esperar poll. */
  status?: string | null;
  onPago: () => void;
}) {
  const [aberto, setAberto] = useState<"pix" | "doc" | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [doc, setDoc] = useState<{ dados: DadosAtestado; modelo?: ModeloAtestado } | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [cupom, setCupom] = useState("");
  const [cupomOk, setCupomOk] = useState("");
  const [pctConta, setPctConta] = useState(0);
  const [liberadoLocal, setLiberadoLocal] = useState(() => pago || status === "validado");
  const btnGerarRef = useRef<HTMLButtonElement>(null);
  const onPagoRef = useRef(onPago);
  onPagoRef.current = onPago;

  const liberado = liberadoLocal || pago || status === "validado";

  useEffect(() => {
    if (pago || status === "validado") setLiberadoLocal(true);
  }, [pago, status]);

  useEffect(() => {
    void descontoPercentualConta()
      .then((r) => setPctConta(r.percentual))
      .catch(() => setPctConta(0));
  }, []);

  // Se o admin validar com o paciente na conta, libera Ver/baixar sem depender só do prop.
  useEffect(() => {
    if (liberado) return;
    let ativo = true;
    const checar = () => {
      void meuAtestado({ data: { codigo } })
        .then((r) => {
          if (!ativo || !r?.pago) return;
          setLiberadoLocal(true);
          onPagoRef.current();
        })
        .catch(() => {});
    };
    checar();
    const t = setInterval(checar, 3000);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") checar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      ativo = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [codigo, liberado]);

  async function pagar() {
    setAberto("pix");
    setErro("");
    setCarregando(true);
    setConfirmado(false);
    setPix(null);
    setCupomOk("");
    try {
      if (pctConta > 0 || cupom.trim()) {
        try {
          const d = await aplicarCupomPedido({
            data: {
              pedidoCodigo: codigo,
              ...(cupom.trim() ? { cupomCodigo: cupom.trim() } : {}),
            },
          });
          setCupomOk(`${d.percentual}% OFF (−R$ ${d.desconto.toFixed(2).replace(".", ",")})`);
          setPctConta(d.percentual);
        } catch (e) {
          if (cupom.trim()) throw e;
        }
      }
      const r = await gerarPix({ data: { codigo, origem: window.location.origin } });
      if (r.status === "pago") {
        onPago();
        setAberto(null);
        return;
      }
      setPix({ qrCode: r.qrCode, qrCodeText: r.qrCodeText, valor: r.valor });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o Pix.");
    } finally {
      setCarregando(false);
    }
  }

  async function ver() {
    setAberto("doc");
    setErro("");
    setCarregando(true);
    try {
      const r = await meuAtestado({ data: { codigo } });
      if (!r) throw new Error("Atestado não encontrado.");
      const c = r.campos;
      const s = (k: string) => (c[k] as string | null) ?? null;
      setDoc({
        dados: {
          codigo: s("codigo") ?? codigo,
          pacienteNome: s("paciente_nome") ?? "",
          cpf: s("cpf") ?? undefined,
          nascimento: s("nascimento"),
          endereco: s("endereco"),
          cep: s("cep"),
          cidade: s("cidade") ?? undefined,
          estado: s("estado") ?? undefined,
          hospital: s("hospital") ?? undefined,
          dias: Number(c["dias"] ?? 1),
          inicio: s("inicio_sintomas") ?? "",
          cid: s("cid"),
          medicoNome: s("medico_nome"),
          medicoCrm: s("medico_crm"),
          medicoUf: s("medico_uf"),
          dataEmissao: s("data_emissao"),
          emitidoEm: s("emitido_em"),
          textoCorpo: s("texto_corpo"),
          tipoAssinatura: Array.isArray(c["extras"]) &&
            (c["extras"] as string[]).some((e) => String(e).toLowerCase() === "assinatura_fisica")
              ? "fisica"
              : "digital",
          corPapel: lerCorPapel(Array.isArray(c["extras"]) ? (c["extras"] as string[]) : null),
        },
        ...(r.modelo ? { modelo: r.modelo as unknown as ModeloAtestado } : {}),
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao abrir o atestado.");
    } finally {
      setCarregando(false);
    }
  }

  const temPix = !!pix;

  useEffect(() => {
    if (aberto !== "pix" || !temPix || confirmado) return;
    let ativo = true;
    const checar = () => {
      void statusPagamento({ data: { codigo } })
        .then((r) => {
          if (!ativo || r.status !== "pago") return;
          ativo = false;
          clearInterval(t);
          setConfirmado(true);
          setTimeout(() => {
            setAberto(null);
            setConfirmado(false);
            onPagoRef.current();
          }, 1800);
        })
        .catch(() => {});
    };
    const t = setInterval(checar, 3000);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") checar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      ativo = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [aberto, temPix, codigo, confirmado]);

  // Altura do teclado (iOS): encaixa o modal na área visível pra não cobrir o botão.
  useEffect(() => {
    if (aberto !== "pix") return;
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      document.documentElement.style.setProperty("--pix-vvh", `${Math.round(vv.height)}px`);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      document.documentElement.style.removeProperty("--pix-vvh");
    };
  }, [aberto]);

  const qrSrc = pix?.qrCode
    ? pix.qrCode.startsWith("data:") || pix.qrCode.startsWith("http")
      ? pix.qrCode
      : `data:image/png;base64,${pix.qrCode}`
    : null;

  return (
    <>
      {liberado ? (
        <button
          type="button"
          onClick={() => void ver()}
          className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          <Eye className="size-3.5" /> Ver / baixar atestado
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setAberto("pix");
            setErro("");
            setPix(null);
            setConfirmado(false);
            setCupomOk("");
          }}
          className="inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-deep-foreground"
        >
          <CreditCard className="size-3.5" /> Pagar agora
        </button>
      )}

      <Dialog
        open={aberto === "pix"}
        onOpenChange={(o) => {
          if (!o) setAberto(null);
        }}
      >
        <DialogContent
          className="flex w-[min(100%-1.5rem,28rem)] max-h-[min(88dvh,var(--pix-vvh,88dvh))] translate-x-[-50%] translate-y-[-50%] flex-col gap-0 overflow-hidden rounded-3xl border-border p-0 shadow-2xl [&>button]:z-10 [&>button]:text-white/80 [&>button]:hover:opacity-100"
        >
          {confirmado ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <div className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
                <Check className="size-8" />
              </div>
              <p className="text-lg font-extrabold">Pagamento confirmado! 🎉</p>
              <p className="text-sm text-muted-foreground">Seu atestado original está liberado.</p>
            </div>
          ) : (
            <>
              <div className="relative shrink-0 bg-gradient-to-br from-deep to-primary px-6 pb-5 pt-5 text-deep-foreground">
                <div className="flex items-center gap-2">
                  <QrCode className="size-5" />
                  <p className="text-base font-extrabold">Pagamento via Pix</p>
                </div>
                <p className="mt-1 text-xs opacity-80">
                  Escaneie o QR Code ou copie o código — confirmação automática.
                </p>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 text-center">
                {carregando && (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <Loader2 className="size-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Gerando o seu Pix…</p>
                  </div>
                )}

                {!pix && !carregando && (
                  <div className="w-full space-y-3 text-left">
                    {pctConta > 0 && (
                      <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
                        {pctConta}% OFF na conta — aplica ao gerar o Pix
                      </p>
                    )}
                    <label className="block text-sm">
                      <span className="font-semibold">Adicionar outro cupom (opcional)</span>
                      <input
                        value={cupom}
                        onChange={(e) => setCupom(e.target.value.toUpperCase())}
                        onFocus={() => {
                          window.setTimeout(() => {
                            btnGerarRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                          }, 350);
                        }}
                        placeholder="Ex.: NATAL20"
                        enterKeyHint="done"
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm uppercase outline-none focus:border-primary"
                      />
                    </label>
                    {cupomOk && <p className="text-xs font-semibold text-primary">{cupomOk}</p>}
                    {erro && (
                      <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        {erro}
                      </p>
                    )}
                  </div>
                )}

                {pix && !carregando && !erro && (
                  <div className="flex flex-col items-center gap-4">
                    <div className="flex flex-col items-center">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Valor a pagar
                      </p>
                      <p className="text-3xl font-extrabold tabular-nums">
                        R$ {pix.valor.toFixed(2).replace(".", ",")}
                      </p>
                    </div>

                    {qrSrc && (
                      <div className="rounded-2xl border border-border bg-background p-3 shadow-sm">
                        <img src={qrSrc} alt="QR Code Pix" className="size-52 rounded-xl" />
                      </div>
                    )}

                    <ol className="w-full space-y-1 rounded-xl bg-muted p-3 text-left text-xs text-muted-foreground">
                      <li>
                        <span className="font-semibold text-foreground">1.</span> Abra o app do seu banco e
                        toque em Pix
                      </li>
                      <li>
                        <span className="font-semibold text-foreground">2.</span> Escaneie o QR Code ou cole o
                        código abaixo
                      </li>
                      <li>
                        <span className="font-semibold text-foreground">3.</span> Pronto! A confirmação é
                        automática ✨
                      </li>
                    </ol>

                    {pix.qrCodeText && (
                      <div className="w-full space-y-2">
                        <div className="rounded-2xl border border-border bg-muted p-3">
                          <p className="mb-1 flex items-center gap-1.5 text-left text-xs font-semibold text-muted-foreground">
                            <Copy className="size-3.5" /> Pix copia e cola
                          </p>
                          <p
                            className="line-clamp-2 break-all text-left font-mono text-[11px] leading-relaxed text-muted-foreground"
                            title={pix.qrCodeText}
                          >
                            {pix.qrCodeText}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(pix.qrCodeText ?? "");
                            setCopiado(true);
                            setTimeout(() => setCopiado(false), 3000);
                          }}
                          className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold shadow-sm transition-colors ${
                            copiado
                              ? "bg-primary text-primary-foreground"
                              : "bg-gold text-deep-foreground hover:bg-gold/90"
                          }`}
                        >
                          {copiado ? <Check className="size-5" /> : <Copy className="size-4" />}
                          {copiado ? "Código copiado!" : "Copiar código Pix"}
                        </button>
                      </div>
                    )}

                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                        <span className="relative inline-flex size-2 rounded-full bg-primary" />
                      </span>
                      Aguardando pagamento… confirmamos sozinhos
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <ShieldCheck className="size-3.5 text-primary" /> Pagamento seguro processado pelo
                      gateway oficial
                    </p>
                  </div>
                )}
              </div>

              {!pix && !carregando && (
                <div className="shrink-0 border-t border-border bg-background px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <button
                    ref={btnGerarRef}
                    type="button"
                    onClick={() => void pagar()}
                    className="h-11 w-full rounded-2xl bg-primary font-semibold text-primary-foreground"
                  >
                    {cupom.trim() ? "Aplicar cupom e gerar Pix" : "Gerar Pix"}
                  </button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={aberto === "doc"}
        onOpenChange={(o) => {
          if (!o) setAberto(null);
        }}
      >
        <DialogContent className="max-h-[min(92dvh,var(--pix-vvh,92dvh))] w-[min(100%-1.5rem,48rem)] overflow-y-auto rounded-3xl border-border bg-surface p-3 sm:p-5">
          <div className="pr-10">
            <p className="font-semibold">Seu atestado original</p>
            <p className="text-xs text-muted-foreground">
              Confira o documento e use as opções de download abaixo.
            </p>
          </div>
          {carregando && (
            <div className="grid min-h-52 place-items-center">
              <Loader2 className="size-7 animate-spin text-primary" />
            </div>
          )}
          {erro && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {erro}
            </p>
          )}
          {doc && !carregando && (
            <PreviaAtestado
              dados={doc.dados}
              previa={false}
              validado
              cliente
              {...(doc.modelo ? { modelo: doc.modelo } : {})}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
