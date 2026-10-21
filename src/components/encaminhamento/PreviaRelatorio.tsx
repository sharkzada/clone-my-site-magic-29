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
}: {
  dados: DadosRelatorio;
  emitido: boolean;
  acoes?: React.ReactNode;
  onEditarCampo?: (campo: string) => void;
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

  async function gerarImagem(alvo: HTMLDivElement | null) {
    if (!alvo) return null;
    return toBlob(alvo, { pixelRatio: 4, cacheBust: true, backgroundColor: "#ffffff" });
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

  async function baixarPng() {
    const blob = await gerarImagem(ref.current);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-${nomeArquivo}-${dados.codigo}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold">
        Paciente: {dados.paciente_nome || "—"} · Código: {dados.codigo}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copiar(ref.current, emitido ? "Documento" : "Prévia protegida")}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Copy className="size-4" /> Copiar {emitido ? "documento" : "prévia protegida"}
        </button>
        {!emitido && (
          <>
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
          </>
        )}
        <button
          type="button"
          onClick={() => void baixarPng()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
        >
          <Download className="size-4" /> Baixar imagem
        </button>
        <button
          type="button"
          onClick={() =>
            void baixarComoPdf(
              refFinal.current,
              `relatorio-${nomeArquivo}-${dados.codigo}.pdf`,
            )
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

      <p className="text-xs text-muted-foreground">
        Clique em um campo do documento para editar (mesmo sistema dos atestados).
      </p>

      <div ref={ref} className="mx-auto w-full max-w-md overflow-hidden bg-white shadow-md ring-1 ring-black/10">
        <RelatorioMedicoDocumento
          dados={dados}
          marcaDagua={!emitido}
          onEditarCampo={onEditarCampo}
        />
      </div>

      <div className="pointer-events-none absolute -left-[9999px] top-0 w-[820px]" aria-hidden>
        <div ref={refMarca}>
          <RelatorioMedicoDocumento dados={dados} marcaDagua={!emitido} />
        </div>
        <div ref={refFinal}>
          <RelatorioMedicoDocumento dados={dados} marcaDagua={false} />
        </div>
      </div>
    </div>
  );
}
