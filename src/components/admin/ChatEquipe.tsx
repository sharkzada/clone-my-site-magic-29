import { comprimirImagem, lerPdfComoDataUrl } from "@/lib/imagem-chat";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCheck, CreditCard, FileText, MessageCircle, Paperclip, Send } from "lucide-react";
import { AvisoNotificacoes } from "@/components/site/AvisoNotificacoes";
import { AnexoPdfChat } from "@/components/site/AnexoPdfChat";
import { EditorDocumentoEncaminhamento } from "@/components/admin/EditorDocumentoEncaminhamento";
import {
  assumirConversa,
  finalizarConversa,
  listarConversas,
  mensagensEquipe,
  urgenciaFila,
  type ConversaResumo,
  type MensagemChat,
} from "@/lib/chat.functions";
import { criarCobrancaChat } from "@/lib/cobrancas-chat.functions";
import { encaminhamentoDaConversa } from "@/lib/encaminhamentos.functions";
import type { Encaminhamento } from "@/lib/encaminhamento-tipos";

const horaCurta = (d: string) =>
  new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const diaHora = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

function rotuloCanal(c: ConversaResumo["canal"]) {
  if (c === "suporte") return "Suporte";
  if (c === "encaminhamento") return "Encaminhamento";
  return "Atestado";
}

function tempoEspera(iso: string | null) {
  if (!iso) return "";
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h}h${min % 60 ? ` ${min % 60}m` : ""}`;
}

function classeLinhaFila(c: ConversaResumo, ativa: boolean) {
  if (ativa) return "bg-[#2a3942]";
  if (c.finalizada_em) return "opacity-55 hover:bg-[#202c33]";
  if (c.aguardando) {
    const u = urgenciaFila(c.atendente_pedido_em);
    if (u === "urgente") return "bg-red-500/15 hover:bg-red-500/25";
    if (u === "atencao") return "bg-amber-500/15 hover:bg-amber-500/25";
    return "bg-[#00a884]/10 hover:bg-[#00a884]/20";
  }
  if (c.nao_lidas > 0) return "bg-[#00a884]/10 hover:bg-[#202c33]";
  return "hover:bg-[#202c33]";
}

type FiltroFila = "ativas" | "fila" | "minhas" | "finalizadas";

export function ChatEquipe() {
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [filtro, setFiltro] = useState<FiltroFila>("ativas");
  const [ativa, setAtiva] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [abaPainel, setAbaPainel] = useState<"chat" | "documento">("chat");
  const [doc, setDoc] = useState<Encaminhamento | null>(null);
  const [docErro, setDocErro] = useState("");
  const [docCarregando, setDocCarregando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [cobrarAberto, setCobrarAberto] = useState(false);
  const [cobrarValor, setCobrarValor] = useState("");
  const [cobrarDesc, setCobrarDesc] = useState("Documento médico");
  const [cobrando, setCobrando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const fotoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  async function recarregarLista() {
    const c = await listarConversas({
      data: { incluirFinalizadas: filtro === "finalizadas" },
    });
    setConversas(c);
    setErro("");
  }

  useEffect(() => {
    const carregar = () => void recarregarLista().catch((e) => setErro((e as Error).message));
    void carregar();
    const id = setInterval(carregar, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro]);

  useEffect(() => {
    if (!ativa) return;
    const carregar = () =>
      mensagensEquipe({ data: { conversaId: ativa } }).then((r) => setMsgs(r.mensagens));
    void carregar();
    const id = setInterval(carregar, 4000);
    return () => clearInterval(id);
  }, [ativa]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const listaFiltrada = useMemo(() => {
    if (filtro === "fila") return conversas.filter((c) => c.aguardando && !c.finalizada_em);
    if (filtro === "minhas") return conversas.filter((c) => c.operador_codigo && !c.aguardando && !c.finalizada_em);
    if (filtro === "finalizadas") return conversas.filter((c) => Boolean(c.finalizada_em));
    return conversas.filter((c) => !c.finalizada_em);
  }, [conversas, filtro]);

  const naFila = conversas.filter((c) => c.aguardando && !c.finalizada_em).length;
  const atual = conversas.find((c) => c.id === ativa);
  const ehEncaminhamento = atual?.canal === "encaminhamento";

  useEffect(() => {
    setAbaPainel("chat");
    setDoc(null);
    setDocErro("");
  }, [ativa]);

  useEffect(() => {
    if (!ativa || !ehEncaminhamento || abaPainel !== "documento") return;
    setDocCarregando(true);
    setDocErro("");
    encaminhamentoDaConversa({ data: { conversaId: ativa } })
      .then((d) => {
        setDoc(d);
        if (!d) setDocErro("Nenhum documento ligado a esta conversa ainda.");
      })
      .catch((e) => setDocErro((e as Error).message))
      .finally(() => setDocCarregando(false));
  }, [ativa, ehEncaminhamento, abaPainel]);

  async function enviarFoto(f: File | undefined) {
    if (!f || !ativa) return;
    try {
      const imagem = await comprimirImagem(f);
      const r = await mensagensEquipe({ data: { conversaId: ativa, texto, imagem } });
      setMsgs(r.mensagens);
      setTexto("");
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }

  async function enviarPdf(f: File | undefined) {
    if (!f || !ativa) return;
    try {
      const anexo = await lerPdfComoDataUrl(f);
      const r = await mensagensEquipe({
        data: { conversaId: ativa, texto: texto.trim() || "📄 Documento PDF", anexo },
      });
      setMsgs(r.mensagens);
      setTexto("");
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar o PDF.");
    } finally {
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!ativa || !texto.trim()) return;
    const r = await mensagensEquipe({ data: { conversaId: ativa, texto } });
    setMsgs(r.mensagens);
    setTexto("");
    await recarregarLista();
  }

  async function pegar(id?: string) {
    const alvo = id ?? ativa;
    if (!alvo) return;
    try {
      await assumirConversa({ data: { conversaId: alvo } });
      setAtiva(alvo);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível pegar o chat.");
    }
  }

  async function finalizar() {
    if (!ativa) return;
    if (!confirm("Finalizar este atendimento? O paciente some da fila ativa.")) return;
    setFinalizando(true);
    try {
      await finalizarConversa({ data: { conversaId: ativa } });
      setAtiva(null);
      setMsgs([]);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível finalizar.");
    } finally {
      setFinalizando(false);
    }
  }

  async function enviarCobranca() {
    if (!ativa) return;
    setCobrando(true);
    try {
      await criarCobrancaChat({
        data: {
          conversaId: ativa,
          valor: cobrarValor,
          descricao: cobrarDesc || "Documento médico",
        },
      });
      setCobrarAberto(false);
      setCobrarValor("");
      const r = await mensagensEquipe({ data: { conversaId: ativa } });
      setMsgs(r.mensagens);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível criar a cobrança.");
    } finally {
      setCobrando(false);
    }
  }

  const filtros: { id: FiltroFila; rotulo: string; n?: number }[] = [
    { id: "ativas", rotulo: "Ativas" },
    { id: "fila", rotulo: "Na fila", n: naFila },
    { id: "minhas", rotulo: "Em atendimento" },
    { id: "finalizadas", rotulo: "Finalizadas" },
  ];

  return (
    <div className="mt-2 flex flex-col gap-2">
      <AvisoNotificacoes texto="Ative as notificações para o sistema apitar quando um paciente entrar na fila ou mandar mensagem." />

      <div className="flex flex-wrap items-center gap-1.5">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filtro === f.id
                ? "bg-teal-700 text-white"
                : "border border-teal-900/10 bg-white text-slate-500"
            }`}
          >
            {f.rotulo}
            {typeof f.n === "number" && f.n > 0 ? ` (${f.n})` : ""}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#00a884]" /> Fila
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-amber-500" /> Atenção
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-500" /> Urgente
          </span>
        </div>
      </div>

      <div className="grid h-[calc(100dvh-10rem)] min-h-[560px] overflow-hidden rounded-2xl border border-[#1f2c34] bg-[#111b21] shadow-lg md:grid-cols-[340px_1fr]">
        <aside className={`flex min-h-0 flex-col border-r border-[#222d34] ${ativa ? "hidden md:flex" : "flex"}`}>
          <div className="shrink-0 border-b border-[#222d34] bg-[#202c33] px-4 py-3 text-[#e9edef]">
            <p className="font-bold">Conversas</p>
            <p className="text-[11px] text-[#8696a0]">
              {listaFiltrada.length} · {naFila} na fila · igual ao app do paciente
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#111b21]">
            {erro && <p className="p-4 text-sm text-red-400">{erro}</p>}
            {!erro && listaFiltrada.length === 0 && (
              <p className="p-4 text-sm text-[#8696a0]">Nenhuma conversa neste filtro.</p>
            )}
            {listaFiltrada.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAtiva(c.id)}
                className={`flex w-full items-center gap-3 border-b border-[#222d34] px-3 py-3 text-left transition-colors ${classeLinhaFila(
                  c,
                  ativa === c.id,
                )}`}
              >
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-base font-bold text-white">
                  {c.nome.slice(0, 1).toUpperCase()}
                  {c.aguardando && (
                    <span
                      className={`absolute -right-0.5 -top-0.5 size-3 rounded-full ring-2 ring-[#111b21] ${
                        urgenciaFila(c.atendente_pedido_em) === "urgente"
                          ? "animate-pulse bg-red-500"
                          : urgenciaFila(c.atendente_pedido_em) === "atencao"
                            ? "bg-amber-500"
                            : "bg-[#00a884]"
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-semibold text-[#e9edef]">{c.nome}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-[#8696a0]">
                      {c.aguardando
                        ? tempoEspera(c.atendente_pedido_em)
                        : horaCurta(c.ultima_mensagem_em)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[12px] text-[#8696a0]">{c.ultima || "—"}</span>
                    {c.nao_lidas > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-[#00a884] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {c.nao_lidas}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-[#667781]">
                    {rotuloCanal(c.canal)}
                    {c.personalizado ? " · Personalizado" : ""}
                    {c.finalizada_em
                      ? " · Finalizada"
                      : c.aguardando
                        ? " · Na fila"
                        : c.operador_codigo
                          ? ` · ${c.operador_codigo}`
                          : " · Livre"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section
          className={`flex min-h-0 flex-col ${ativa ? "flex" : "hidden md:flex"}`}
          style={{
            backgroundColor: "#0b141a",
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg width='60' height='60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/svg%3E\")",
          }}
        >
          {!atual ? (
            <div className="m-auto max-w-sm px-6 text-center text-sm text-[#8696a0]">
              <MessageCircle className="mx-auto mb-3 size-12 opacity-40" />
              <p className="font-semibold text-[#e9edef]">Fila de atendimento</p>
              <p className="mt-1">
                Paciente entra na fila → você pega → some para os outros → finalize ao concluir.
              </p>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-3 bg-[#075e54] px-3 py-2.5 text-white shadow-md">
                <button type="button" className="md:hidden" onClick={() => setAtiva(null)} aria-label="Voltar">
                  ←
                </button>
                <div className="flex size-10 items-center justify-center rounded-full bg-[#128c7e] text-sm font-bold ring-2 ring-white/20">
                  {atual.nome.slice(0, 1).toUpperCase()}
                </div>
                <div className="mr-auto min-w-0 leading-tight">
                  <p className="truncate font-semibold">{atual.nome}</p>
                  <p className="truncate text-[11px] text-white/80">
                    {rotuloCanal(atual.canal)}
                    {atual.operador_codigo ? ` · ${atual.operador_codigo}` : " · sem operador"}
                    {atual.aguardando
                      ? ` · na fila · ${tempoEspera(atual.atendente_pedido_em)}`
                      : " · online"}
                    {atual.finalizada_em ? " · finalizada" : ""}
                  </p>
                </div>
                {!atual.operador_codigo && !atual.finalizada_em && (
                  <button
                    type="button"
                    onClick={() => void pegar()}
                    className="rounded-full bg-[#00a884] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Pegar chat
                  </button>
                )}
                {atual.operador_codigo && !atual.finalizada_em && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#00a884] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <CreditCard className="size-3.5" /> Cobrar
                    </button>
                    <button
                      type="button"
                      disabled={finalizando}
                      onClick={() => void finalizar()}
                      className="inline-flex items-center gap-1 rounded-full border border-white/30 px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                    >
                      <CheckCheck className="size-3.5" /> Finalizar
                    </button>
                  </>
                )}
              </div>

              {cobrarAberto && (
                <div className="shrink-0 space-y-2 border-b border-white/5 bg-[#1f2c34] p-3">
                  <p className="text-xs font-semibold text-[#e9edef]">Cobrar via HubPay (Pix)</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={cobrarValor}
                      onChange={(e) => setCobrarValor(e.target.value)}
                      placeholder="Valor R$ (ex: 49,90)"
                      inputMode="decimal"
                      className="min-w-[8rem] flex-1 rounded-xl border-0 bg-[#2a3942] px-3 py-2 text-sm text-[#e9edef] outline-none"
                    />
                    <input
                      value={cobrarDesc}
                      onChange={(e) => setCobrarDesc(e.target.value)}
                      placeholder="Descrição (receita, laudo…)"
                      className="min-w-[10rem] flex-[2] rounded-xl border-0 bg-[#2a3942] px-3 py-2 text-sm text-[#e9edef] outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={cobrando || !cobrarValor.trim()}
                      onClick={() => void enviarCobranca()}
                      className="rounded-full bg-[#00a884] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {cobrando ? "Enviando…" : "Enviar cobrança ao paciente"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(false)}
                      className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-[#e9edef]"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {ehEncaminhamento && (
                <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-white/5 bg-[#1f2c34] p-1.5">
                  <button
                    type="button"
                    onClick={() => setAbaPainel("chat")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "chat" ? "bg-[#00a884] text-white" : "text-[#8696a0]"
                    }`}
                  >
                    <MessageCircle className="size-3.5" /> Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaPainel("documento")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "documento" ? "bg-[#00a884] text-white" : "text-[#8696a0]"
                    }`}
                  >
                    <FileText className="size-3.5" /> Editar documento
                  </button>
                </div>
              )}

              {abaPainel === "documento" && ehEncaminhamento ? (
                <div className="min-h-0 flex-1 overflow-y-auto bg-white">
                  {docCarregando && (
                    <p className="p-4 text-sm text-slate-500">Carregando documento…</p>
                  )}
                  {docErro && <p className="p-4 text-sm text-red-600">{docErro}</p>}
                  {doc && (
                    <EditorDocumentoEncaminhamento
                      key={doc.id}
                      inicial={doc}
                      compacto
                      onSalvo={setDoc}
                    />
                  )}
                </div>
              ) : (
                <>
                  <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-3 md:px-6">
                    {msgs.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.autor === "equipe" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[min(85%,42rem)] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[14.5px] leading-snug shadow-sm ${
                            m.autor === "equipe"
                              ? "rounded-tr-sm bg-[#005c4b] text-[#e9edef]"
                              : "rounded-tl-sm bg-[#202c33] text-[#e9edef]"
                          }`}
                        >
                          {m.imagem && (
                            <a href={m.imagem} target="_blank" rel="noreferrer" className="mb-1 block">
                              <img
                                src={m.imagem}
                                alt="Foto enviada"
                                className="max-h-72 w-full rounded-xl object-cover"
                              />
                            </a>
                          )}
                          {m.anexo && <AnexoPdfChat anexo={m.anexo} escuro />}
                          {m.texto}
                          <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] text-white/45">
                            {diaHora(m.created_at)}
                            {m.autor === "equipe" && (
                              <svg
                                viewBox="0 0 18 10"
                                className={`h-2.5 w-4 ${m.lida_paciente ? "text-[#53bdeb]" : "text-current opacity-60"}`}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-label={m.lida_paciente ? "Visualizada" : "Entregue"}
                              >
                                <path d="M1 5.5 3.5 8 8 2.5" />
                                <path d="M7 5.5 9.5 8 14 2.5" />
                              </svg>
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                    <div ref={fim} />
                  </div>

                  {atual.finalizada_em ? (
                    <div className="shrink-0 border-t border-white/5 bg-[#1f2c34] p-4 text-center text-sm text-[#8696a0]">
                      Atendimento finalizado. Se o paciente pedir de novo na conta, volta para a fila.
                    </div>
                  ) : !atual.operador_codigo ? (
                    <div className="shrink-0 border-t border-white/5 bg-[#1f2c34] p-4 text-center">
                      <p className="mb-3 text-sm text-[#8696a0]">
                        Na fila. Ao pegar, some da lista dos outros operadores.
                      </p>
                      <button
                        type="button"
                        onClick={() => void pegar()}
                        className="rounded-full bg-[#00a884] px-6 py-2.5 text-sm font-bold text-white"
                      >
                        Pegar chat
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void enviar(e)}
                      className="flex shrink-0 items-center gap-1.5 border-t border-white/5 bg-[#1f2c34] px-2 py-2"
                    >
                      <input
                        ref={fotoRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void enviarFoto(e.target.files?.[0])}
                      />
                      <input
                        ref={pdfRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={(e) => void enviarPdf(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => fotoRef.current?.click()}
                        aria-label="Enviar foto"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-[#8696a0]"
                      >
                        <Camera className="size-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => pdfRef.current?.click()}
                        aria-label="Enviar PDF"
                        title="Enviar PDF"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-[#8696a0]"
                      >
                        <Paperclip className="size-5" />
                      </button>
                      <input
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder="Digite uma mensagem"
                        className="min-h-11 flex-1 rounded-full border-0 bg-[#2a3942] px-4 py-2.5 text-[15px] text-[#e9edef] outline-none placeholder:text-[#8696a0]"
                      />
                      <button
                        type="submit"
                        aria-label="Enviar"
                        className="flex size-11 items-center justify-center rounded-full bg-[#00a884] text-white"
                      >
                        <Send className="size-5" />
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
