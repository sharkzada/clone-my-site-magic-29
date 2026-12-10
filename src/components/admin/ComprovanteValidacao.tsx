import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import {
  definirStatus,
  listarPagaramComprovante,
} from "@/lib/atestados.functions";
import {
  abrirComprovantePdf,
  formatarDataHora,
  moeda,
  type AtestadoRegistro,
} from "@/lib/atestado-tipos";
import {
  extrairComprovantePdf,
  temComprovantePdf,
} from "@/lib/comprovante-pagamento";
import { formatarTelefone } from "@/lib/formato";
import { comprimirImagem, lerPdfComoDataUrl } from "@/lib/imagem-chat";
import { useNomesOperadores } from "@/lib/operadores";
import { rotuloTipoDocumento } from "@/lib/tipos-documento-atestado";

export { temComprovantePdf };

function abrirDoItem(item: AtestadoRegistro) {
  abrirComprovantePdf(extrairComprovantePdf(item) || item.comprovante_pagamento);
}

function ehPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function ehFoto(file: File) {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(file.name);
}

/** Modal: anexa PDF ou foto do comprovante e só então valida o documento. */
export function ModalValidarComComprovante({
  item,
  onFechar,
  onValidado,
}: {
  item: AtestadoRegistro;
  onFechar: () => void;
  onValidado: (item: AtestadoRegistro) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState("");
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function aoEscolher(file: File | null) {
    setErro("");
    if (!file) {
      setArquivo("");
      setNomeArquivo("");
      return;
    }
    try {
      const dataUrl = ehFoto(file)
        ? await comprimirImagem(file)
        : ehPdf(file)
          ? await lerPdfComoDataUrl(file)
          : (() => {
              throw new Error("Escolha um PDF ou uma foto (JPG/PNG).");
            })();
      setArquivo(dataUrl);
      setNomeArquivo(file.name);
    } catch (e) {
      setArquivo("");
      setNomeArquivo("");
      setErro((e as Error).message);
    }
  }

  async function confirmar() {
    setErro("");
    if (!arquivo) {
      setErro("Anexe o comprovante de pagamento (PDF ou foto).");
      return;
    }
    setSalvando(true);
    try {
      const r = await definirStatus({
        data: { id: item.id, status: "validado", comprovantePdf: arquivo },
      });
      onValidado({
        ...item,
        status: "validado",
        comprovante_pagamento: arquivo,
        validado_em: new Date().toISOString(),
        codigo: r.codigo || item.codigo,
      });
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
      <div className="my-8 w-full max-w-lg rounded-2xl bg-background p-6 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">Validar · {item.codigo}</h3>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-full border border-border p-1.5"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground">
          Paciente: <span className="font-semibold text-foreground">{item.paciente_nome}</span>
        </p>
        <p className="mt-3 text-sm font-semibold">Comprovante de pagamento</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Baixe o comprovante no WhatsApp e anexe aqui em PDF ou foto (JPG/PNG) antes de
          concluir a validação.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,image/*"
          className="hidden"
          onChange={(e) => void aoEscolher(e.target.files?.[0] ?? null)}
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted/40"
          >
            <FileText className="size-4" />
            {arquivo ? "Trocar arquivo" : "Escolher PDF ou foto"}
          </button>
          {nomeArquivo ? (
            <span className="truncate text-xs font-semibold text-primary">{nomeArquivo}</span>
          ) : (
            <span className="text-xs text-muted-foreground">Nenhum arquivo selecionado</span>
          )}
        </div>

        {arquivo.startsWith("data:image/") ? (
          <img
            src={arquivo}
            alt="Prévia do comprovante"
            className="mt-3 max-h-48 rounded-xl border border-border object-contain"
          />
        ) : null}

        {erro ? (
          <p className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {erro}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirmar()}
            disabled={salvando || !arquivo}
            className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep disabled:opacity-50"
          >
            {salvando ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            Validar documento
          </button>
        </div>
      </div>
    </div>
  );
}

/** Aba: clientes que pagaram (validados com comprovante PDF). */
export function PagaramComprovantePainel() {
  const [itens, setItens] = useState<AtestadoRegistro[]>([]);
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [porPagina, setPorPagina] = useState(20);
  const [carregando, setCarregando] = useState(false);
  const [msg, setMsg] = useState("");
  const nomesOperadores = useNomesOperadores();
  const paginas = Math.max(1, Math.ceil(total / porPagina));

  async function carregar(p = pagina, b = busca) {
    setCarregando(true);
    setMsg("");
    try {
      const r = await listarPagaramComprovante({ data: { busca: b, pagina: p } });
      setItens(r.itens as unknown as AtestadoRegistro[]);
      setTotal(r.total);
      setPorPagina(r.porPagina);
      setPagina(r.pagina);
    } catch (e) {
      setMsg((e as Error).message);
      setItens([]);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar(1, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-6 rounded-2xl bg-background p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-lg font-bold">Pagaram · com comprovante</h2>
          <p className="text-xs text-muted-foreground">
            Documentos validados com comprovante (PDF ou foto) anexado. Abra a qualquer momento.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void carregar(1, busca);
          }}
          className="flex items-center gap-2 rounded-full border border-border px-3 py-2"
        >
          <Search className="size-4 text-muted-foreground" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome, código, CPF…"
            className="w-44 bg-transparent text-sm outline-none"
          />
        </form>
        <button
          type="button"
          onClick={() => void carregar()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm"
        >
          <RefreshCw className={`size-4 ${carregando ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </div>

      {msg ? (
        <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-2 text-xs text-destructive">{msg}</p>
      ) : null}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-3 py-2 font-semibold">Quem pagou</th>
              <th className="px-3 py-2 font-semibold">Documento</th>
              <th className="px-3 py-2 font-semibold">Validado em</th>
              <th className="px-3 py-2 font-semibold">Valor</th>
              <th className="px-3 py-2 font-semibold text-right">Comprovante</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((item) => (
              <tr key={item.id} className="border-b border-border/70">
                <td className="px-3 py-3">
                  <p className="font-semibold">{item.paciente_nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatarTelefone(item.telefone)}
                    {item.operador_codigo
                      ? ` · ${nomesOperadores[item.operador_codigo] ?? item.operador_codigo}`
                      : ""}
                  </p>
                </td>
                <td className="px-3 py-3">
                  <p className="font-mono text-xs">{item.codigo}</p>
                  <p className="text-xs text-muted-foreground">
                    {rotuloTipoDocumento(item.problema) || item.problema || "Atestado"}
                    {item.hospital ? ` · ${item.hospital}` : ""}
                  </p>
                </td>
                <td className="px-3 py-3 text-xs">{formatarDataHora(item.validado_em)}</td>
                <td className="px-3 py-3 text-xs font-semibold">{moeda(Number(item.valor ?? 0))}</td>
                <td className="px-3 py-3 text-right">
                  <button
                    type="button"
                    disabled={!temComprovantePdf(item)}
                    onClick={() => abrirDoItem(item)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                  >
                    <FileText className="size-3.5" /> Visualizar comprovante
                  </button>
                </td>
              </tr>
            ))}
            {!itens.length && !carregando ? (
              <tr>
                <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                  Nenhum comprovante anexado ainda.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {total} registro{total === 1 ? "" : "s"} · página {pagina} de {paginas}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pagina <= 1}
            onClick={() => void carregar(pagina - 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={pagina >= paginas}
            onClick={() => void carregar(pagina + 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
