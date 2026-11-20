import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, FileDown, Loader2 } from "lucide-react";
import { toBlob } from "html-to-image";
import { baixarComoPdf } from "@/lib/pdf";
import { slugArquivoDocumento } from "@/lib/tipos-documento-atestado";
import { AtestadoDocumento, type DadosAtestado } from "./AtestadoDocumento";
import type { ModeloAtestado } from "@/lib/modelos";

export function PreviaAtestado({
  dados,
  previa,
  validado,
  acoes,
  copiarAoAbrir,
  cliente,
  modelo,
}: {
  dados: DadosAtestado;
  previa: boolean;
  validado: boolean;
  acoes?: React.ReactNode;
  copiarAoAbrir?: boolean;
  /** Área do cliente: sem copiar prévia protegida e o PDF não aparece como "válido". */
  cliente?: boolean;
  modelo?: ModeloAtestado;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const refMarca = useRef<HTMLDivElement>(null);
  const refFinal = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState("");
  const [copiando, setCopiando] = useState(false);

  const nomeArquivo = dados.pacienteNome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  const tipoSlug = slugArquivoDocumento(
    modelo?.titulo || dados.tituloDocumento || "ATESTADO MÉDICO",
  );
  const baseNome = `${tipoSlug}-${nomeArquivo || "paciente"}`;

  const codigoReal = String(dados.codigo ?? "").toUpperCase();
  const ehPrevia =
    previa ||
    !validado ||
    /PREVIA/i.test(codigoReal) ||
    codigoReal === "CFMP-AT-PREVIA00";

  useEffect(() => {
    if (!copiarAoAbrir) return;
    const t = setTimeout(() => void copiar(ref.current, "Prévia protegida"), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copiarAoAbrir]);


  async function gerarImagem(alvo: HTMLDivElement | null) {
    if (!alvo) return null;
    return toBlob(alvo, { pixelRatio: 4, cacheBust: true, backgroundColor: "#ffffff" });
  }

  async function copiar(alvo: HTMLDivElement | null, rotulo: string) {
    setCopiando(true);
    setMsg("");
    try {
      const blob = await gerarImagem(alvo);
      if (!blob) throw new Error();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setMsg(`${rotulo} copiada! Já pode colar no WhatsApp.`);
    } catch {
      setMsg("Não foi possível copiar. Use o botão de baixar imagem.");
    } finally {
      setCopiando(false);
    }
  }

  async function baixar() {
    const blob = await gerarImagem(ref.current);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseNome}-${dados.codigo}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold">
        Paciente: {dados.pacienteNome || "—"} · Código: {dados.codigo}
      </p>
      {ehPrevia && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-900">
          Prévia — o QR desta tela <b>não valida</b>. Envie o documento ao paciente (código real) e
          só então baixe o PDF final.
        </p>
      )}
      {msg && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
            msg.includes("Não foi")
              ? "border border-destructive/30 bg-destructive/10 text-destructive"
              : "border border-primary/30 bg-primary/10 text-primary"
          }`}
        >
          <Check className="size-4 shrink-0" />
          {msg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!cliente && (
          <button
            type="button"
            disabled={copiando}
            onClick={() => void copiar(ref.current, "Prévia protegida")}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {copiando ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
            Copiar prévia protegida
          </button>
        )}
        {ehPrevia && (
          <>
            <button
              type="button"
              disabled={copiando}
              onClick={() => void copiar(refMarca.current, "Imagem com marca d'água")}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {copiando ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
              Copiar com marca d&apos;água
            </button>
            <button
              type="button"
              onClick={() =>
                void baixarComoPdf(
                  refMarca.current,
                  `previa-SEM-VALIDAR-${baseNome}.pdf`,
                )
              }
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              <FileDown className="size-4" /> Baixar prévia (QR não valida)
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => void baixar()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
        >
          <Download className="size-4" /> Baixar imagem
        </button>
        {!ehPrevia ? (
          <button
            type="button"
            onClick={() =>
              void baixarComoPdf(refFinal.current, `${baseNome}-${dados.codigo}.pdf`)
            }
            className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep"
          >
            <FileDown className="size-4" /> Baixar PDF final
          </button>
        ) : (
          <button
            type="button"
            disabled
            title="Envie o documento primeiro para gerar o código real"
            className="inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm font-semibold text-muted-foreground opacity-60"
          >
            <FileDown className="size-4" /> PDF final (envie antes)
          </button>
        )}
        {acoes}
      </div>

      <div
        ref={ref}
        className="mx-auto w-full max-w-md overflow-hidden bg-white shadow-md ring-1 ring-black/10"
      >
        <AtestadoDocumento
          dados={dados}
          previa={previa}
          validado={validado}
          marcaDagua={!validado}
          {...(modelo ? { modelo } : {})}
        />
      </div>

      {/* Versões fora da tela: prévia protegida e documento final limpo. */}
      <div className="pointer-events-none absolute -left-[9999px] top-0 w-[820px]" aria-hidden>
        <div ref={refMarca}>
          <AtestadoDocumento
            dados={dados}
            previa={!validado}
            validado={false}
            marcaDagua={!validado}
            {...(modelo ? { modelo } : {})}
          />
        </div>
        {/* Versão final assinada, usada para o PDF válido */}
        <div ref={refFinal}>
          <AtestadoDocumento dados={dados} previa={false} validado {...(modelo ? { modelo } : {})} />
        </div>
      </div>
    </div>
  );
}

