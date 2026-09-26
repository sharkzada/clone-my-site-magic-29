import { useEffect, useState } from "react";
import { Copy, CreditCard, Eye, X } from "lucide-react";
import { gerarPix, statusPagamento } from "@/lib/pagamentos.functions";
import { meuAtestado } from "@/lib/clientes.functions";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import type { DadosAtestado } from "@/components/atestado/AtestadoDocumento";
import type { ModeloAtestado } from "@/lib/modelos";

type Pix = { qrCode: string | null; qrCodeText: string | null; valor: number };

export function AtestadoAcoes({ codigo, pago, onPago }: { codigo: string; pago: boolean; onPago: () => void }) {
  const [aberto, setAberto] = useState<"pix" | "doc" | null>(null);
  const [pix, setPix] = useState<Pix | null>(null);
  const [doc, setDoc] = useState<{ dados: DadosAtestado; modelo?: ModeloAtestado } | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  async function pagar() {
    setAberto("pix"); setErro(""); setCarregando(true);
    try {
      const r = await gerarPix({ data: { codigo, origem: window.location.origin } });
      if (r.status === "pago") { onPago(); setAberto(null); return; }
      setPix({ qrCode: r.qrCode, qrCodeText: r.qrCodeText, valor: r.valor });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o Pix.");
    } finally { setCarregando(false); }
  }

  async function ver() {
    setAberto("doc"); setErro(""); setCarregando(true);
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
        },
        ...(r.modelo ? { modelo: r.modelo as unknown as ModeloAtestado } : {}),
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao abrir o atestado.");
    } finally { setCarregando(false); }
  }

  useEffect(() => {
    if (aberto !== "pix" || !pix) return;
    const t = setInterval(() => {
      void statusPagamento({ data: { codigo } }).then((r) => {
        if (r.status === "pago") { clearInterval(t); setAberto(null); onPago(); }
      });
    }, 5000);
    return () => clearInterval(t);
  }, [aberto, pix, codigo, onPago]);

  return (
    <>
      {pago ? (
        <button type="button" onClick={() => void ver()} className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
          <Eye className="size-3.5" /> Ver / baixar atestado
        </button>
      ) : (
        <button type="button" onClick={() => void pagar()} className="inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-deep">
          <CreditCard className="size-3.5" /> Pagar agora
        </button>
      )}
      {aberto && (
        <div className="basis-full rounded-xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold">{aberto === "pix" ? "Pagamento via Pix" : "Seu atestado"}</p>
            <button type="button" onClick={() => setAberto(null)} aria-label="Fechar"><X className="size-4" /></button>
          </div>
          {carregando && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          {aberto === "pix" && pix && !carregando && (
            <div className="flex flex-col items-center gap-3 text-center">
              {pix.qrCode && (
                <img src={pix.qrCode.startsWith("data:") || pix.qrCode.startsWith("http") ? pix.qrCode : `data:image/png;base64,${pix.qrCode}`} alt="QR Code Pix" className="size-48 bg-background p-2" />
              )}
              {pix.qrCodeText && (
                <div className="w-full max-w-md">
                  <p className="mb-1 text-left text-xs font-semibold text-muted-foreground">Pix copia e cola (valor: R$ {Number(pix.valor ?? 0).toFixed(2).replace(".", ",")}):</p>
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2">
                    <p className="min-w-0 flex-1 truncate text-left text-xs text-muted-foreground" title={pix.qrCodeText}>{pix.qrCodeText}</p>
                    <button type="button" onClick={() => { void navigator.clipboard.writeText(pix.qrCodeText ?? ""); setCopiado(true); setTimeout(() => setCopiado(false), 3000); }} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                      <Copy className="size-4" /> {copiado ? "Copiado!" : "Copiar"}
                    </button>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">Assim que o pagamento for confirmado, seu atestado assinado aparece aqui automaticamente.</p>
            </div>
          )}
          {aberto === "doc" && doc && !carregando && (
            <PreviaAtestado dados={doc.dados} previa={false} validado {...(doc.modelo ? { modelo: doc.modelo } : {})} />
          )}
        </div>
      )}
    </>
  );
}
