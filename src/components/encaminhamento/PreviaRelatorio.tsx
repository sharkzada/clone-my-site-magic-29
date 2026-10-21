import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, FileDown } from "lucide-react";
import { toBlob } from "html-to-image";
import { baixarComoPdf } from "@/lib/pdf";
import { RelatorioMedicoDocumento, type DadosRelatorio } from "./RelatorioMedicoDocumento";

/** Mesmo sistema da prévia de atestado: copiar, PDF, marca d'água, original. */
export function PreviaRelatorio({
  dados,
  emitido,
  acoes,
  onEditarCampo,
  copiarAoAbrir,
}: {
  dados: DadosRelatorio;
  emitido: boolean;
  acoes?: React.ReactNode;
  onEditarCampo?: (campo: string) => void;
  /** Copia a prévia com marca d'água ao abrir (como nos atestados). */
  copiarAoAbrir?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const refMarca = useRef<HTMLDivElement>(null);
  const refFinal = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState("");

  const nomeArquivo = (dados.paciente_nome || "paciente")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  useEffect(() => {
    setMsg("");
  }, [dados.codigo]);

  useEffect(() => {
    if (!copiarAoAbrir || emitido) return;
    const t = setTimeout(() => void copiar(refMarca.current, "Prévia com marca d'água"), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copiarAoAbrir, dados.codigo]);

  async function gerarImagem(alvo: HTMLDivElement | null) {
    if (!alvo) return null;
    return toBlob(alvo, { pixelRatio: 3, cacheBust: true, backgroundColor: "#ffffff" });
  }

  async function copiar(alvo: HTMLDivElement | null, rotulo: string) {
    try {
      const blob = await gerarImagem(alvo);
      if (!blob) throw new Error();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setMsg(`${rotulo} copiada como imagem!`);
    } catch {
      setMsg("Não foi possível copiar. Use o botão de baixar.");
    }
    setTimeout(() => setMsg(""), 4000);
  }

  async function baixarPng(alvo: HTMLDivElement | null, sufixo: string) {
    const blob = await gerarImagem(alvo);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-${sufixo}-${nomeArquivo}-${dados.codigo}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold">
        Paciente: {dados.paciente_nome || "—"} · Código: {dados.codigo}
        {!emitido && (
          <span className="ml-2 rounded-full bg-gold/25 px-2 py-0.5 text-[10px] font-bold text-gold-foreground">
            Prévia · não emitido
          </span>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {!emitido && (
          <>
            <button
              type="button"
              onClick={() => void copiar(refMarca.current, "Prévia protegida")}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              <Copy className="size-4" /> Copiar prévia protegida
            </button>
            <button
              type="button"
              onClick={() => void copiar(refMarca.current, "Imagem com marca d'água")}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              <Copy className="size-4" /> Copiar com marca d&apos;água
            </button>
            <button
              type="button"
              onClick={() =>
                void baixarComoPdf(
                  refMarca.current,
                  `relatorio-previa-${nomeArquivo}-${dados.codigo}.pdf`,
                )
              }
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              <FileDown className="size-4" /> Baixar PDF com marca d&apos;água
            </button>
            <button
              type="button"
              onClick={() => void baixarPng(refMarca.current, "previa")}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              <Download className="size-4" /> Baixar imagem (prévia)
            </button>
          </>
        )}
        {emitido && (
          <button
            type="button"
            onClick={() => void copiar(refFinal.current, "Documento")}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Copy className="size-4" /> Copiar documento
          </button>
        )}
        <button
          type="button"
          onClick={() => void baixarPng(refFinal.current, "final")}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
        >
          <Download className="size-4" /> Baixar imagem
        </button>
        <button
          type="button"
          onClick={() =>
            void baixarComoPdf(refFinal.current, `relatorio-${nomeArquivo}-${dados.codigo}.pdf`)
          }
          className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep"
        >
          <FileDown className="size-4" /> Baixar PDF
        </button>
        {acoes}
        {msg && (
          <span className="inline-flex items-center gap-1 text-sm text-primary">
            <Check className="size-4" /> {msg}
          </span>
        )}
      </div>

      {onEditarCampo && (
        <p className="text-xs text-muted-foreground">
          Clique em um campo do documento para editar (mesmo sistema dos atestados).
        </p>
      )}

      <div
        ref={ref}
        className="mx-auto w-full max-w-md overflow-hidden bg-white shadow-md ring-1 ring-black/10"
      >
        <RelatorioMedicoDocumento
          dados={dados}
          marcaDagua={!emitido}
          onEditarCampo={onEditarCampo}
        />
      </div>

      {/* Clones fora da tela para copiar/PDF (largura fixa = html-to-image estável) */}
      <div
        className="pointer-events-none absolute left-0 top-0 -z-10 opacity-0"
        style={{ width: 820 }}
        aria-hidden
      >
        <div ref={refMarca} className="w-[820px] bg-white">
          <RelatorioMedicoDocumento dados={dados} marcaDagua />
        </div>
        <div ref={refFinal} className="w-[820px] bg-white">
          <RelatorioMedicoDocumento dados={dados} marcaDagua={false} />
        </div>
      </div>
    </div>
  );
}
