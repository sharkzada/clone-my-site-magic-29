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
  if (ativa) return "bg-primary/10";
  if (c.finalizada_em) return "bg-muted/40 opacity-70";
  if (c.aguardando) {
    const u = urgenciaFila(c.atendente_pedido_em);
    if (u === "urgente") return "bg-destructive/15 hover:bg-destructive/20";
    if (u === "atencao") return "bg-amber-500/15 hover:bg-amber-500/20";
    return "bg-gold/20 hover:bg-gold/30";
  }
  if (c.nao_lidas > 0) return "bg-primary/5 hover:bg-primary/10";
  return "hover:bg-surface";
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
    <div className="mt-4 flex flex-col gap-3">
      <AvisoNotificacoes texto="Ative as notificações para o sistema apitar quando um paciente entrar na fila ou mandar mensagem." />

      <div className="flex flex-wrap gap-1.5">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filtro === f.id
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-muted-foreground"
            }`}
          >
            {f.rotulo}
            {typeof f.n === "number" && f.n > 0 ? ` (${f.n})` : ""}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-gold" /> Fila (&lt;2 min)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500" /> Atenção (2–5 min)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-destructive" /> Urgente (&gt;5 min)
        </span>
      </div>

      <div className="grid h-[calc(100dvh-11rem)] min-h-[560px] overflow-hidden rounded-2xl border border-border bg-background shadow-sm md:grid-cols-[340px_1fr]">
        <aside className={`flex min-h-0 flex-col border-r border-border ${ativa ? "hidden md:flex" : "flex"}`}>
          <div className="shrink-0 border-b border-border bg-deep px-4 py-3 text-deep-foreground">
            <p className="font-bold">Conversas</p>
            <p className="text-[11px] opacity-80">
              {listaFiltrada.length} · {naFila} na fila
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {erro && <p className="p-4 text-sm text-destructive">{erro}</p>}
            {!erro && listaFiltrada.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">Nenhuma conversa neste filtro.</p>
            )}
            {listaFiltrada.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAtiva(c.id)}
                className={`flex w-full items-center gap-3 border-b border-border/70 px-3 py-3 text-left transition-colors ${classeLinhaFila(
                  c,
                  ativa === c.id,
                )}`}
              >
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                  {c.nome.slice(0, 1).toUpperCase()}
                  {c.aguardando && (
                    <span
                      className={`absolute -right-0.5 -top-0.5 size-3 rounded-full ring-2 ring-background ${
                        urgenciaFila(c.atendente_pedido_em) === "urgente"
                          ? "bg-destructive animate-pulse"
                          : urgenciaFila(c.atendente_pedido_em) === "atencao"
                            ? "bg-amber-500"
                            : "bg-gold"
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-semibold">{c.nome}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                      {c.aguardando
                        ? tempoEspera(c.atendente_pedido_em)
                        : horaCurta(c.ultima_mensagem_em)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[12px] text-muted-foreground">{c.ultima || "—"}</span>
                    {c.nao_lidas > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                        {c.nao_lidas}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground/80">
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

        <section className={`flex min-h-0 flex-col bg-[#e5ddd5]/10 ${ativa ? "flex" : "hidden md:flex"}`}>
          {!atual ? (
            <div className="m-auto max-w-sm px-6 text-center text-sm text-muted-foreground">
              <MessageCircle className="mx-auto mb-3 size-12 opacity-30" />
              <p className="font-semibold text-foreground">Fila de atendimento</p>
              <p className="mt-1">
                Paciente entra na fila → você pega → some para os outros operadores → finalize ao
                concluir.
              </p>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-3 border-b border-border bg-deep px-4 py-3 text-deep-foreground">
                <button type="button" className="md:hidden" onClick={() => setAtiva(null)} aria-label="Voltar">
                  ←
                </button>
                <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {atual.nome.slice(0, 1).toUpperCase()}
                </div>
                <div className="mr-auto min-w-0 leading-tight">
                  <p className="truncate font-semibold">{atual.nome}</p>
                  <p className="truncate text-[11px] opacity-80">
                    {rotuloCanal(atual.canal)}
                    {atual.operador_codigo ? ` · ${atual.operador_codigo}` : " · sem operador"}
                    {atual.aguardando
                      ? ` · na fila · ${tempoEspera(atual.atendente_pedido_em)}`
                      : ""}
                    {atual.finalizada_em ? " · finalizada" : ""}
                  </p>
                </div>
                {!atual.operador_codigo && !atual.finalizada_em && (
                  <button
                    type="button"
                    onClick={() => void pegar()}
                    className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
                  >
                    Pegar chat
                  </button>
                )}
                {atual.operador_codigo && !atual.finalizada_em && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
                    >
                      <CreditCard className="size-3.5" /> Cobrar
                    </button>
                    <button
                      type="button"
                      disabled={finalizando}
                      onClick={() => void finalizar()}
                      className="inline-flex items-center gap-1 rounded-full border border-deep-foreground/30 px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                    >
                      <CheckCheck className="size-3.5" /> Finalizar
                    </button>
                  </>
                )}
              </div>

              {cobrarAberto && (
                <div className="shrink-0 space-y-2 border-b border-border bg-background p-3">
                  <p className="text-xs font-semibold">Cobrar via HubPay (Pix)</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={cobrarValor}
                      onChange={(e) => setCobrarValor(e.target.value)}
                      placeholder="Valor R$ (ex: 49,90)"
                      inputMode="decimal"
                      className="min-w-[8rem] flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm"
                    />
                    <input
                      value={cobrarDesc}
                      onChange={(e) => setCobrarDesc(e.target.value)}
                      placeholder="Descrição (receita, laudo…)"
                      className="min-w-[10rem] flex-[2] rounded-xl border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={cobrando || !cobrarValor.trim()}
                      onClick={() => void enviarCobranca()}
                      className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                    >
                      {cobrando ? "Enviando…" : "Enviar cobrança ao paciente"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(false)}
                      className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {ehEncaminhamento && (
                <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-border bg-background p-1.5">
                  <button
                    type="button"
                    onClick={() => setAbaPainel("chat")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "chat" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <MessageCircle className="size-3.5" /> Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaPainel("documento")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "documento"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <FileText className="size-3.5" /> Editar documento
                  </button>
                </div>
              )}

              {abaPainel === "documento" && ehEncaminhamento ? (
                <div className="min-h-0 flex-1 overflow-y-auto bg-background">
                  {docCarregando && (
                    <p className="p-4 text-sm text-muted-foreground">Carregando documento…</p>
                  )}
                  {docErro && <p className="p-4 text-sm text-destructive">{docErro}</p>}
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
                  <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-4 md:px-8">
                    {msgs.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.autor === "equipe" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[min(85%,42rem)] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-[15px] leading-snug shadow-sm ${
                            m.autor === "equipe"
                              ? "rounded-tr-sm bg-primary text-primary-foreground"
                              : "rounded-tl-sm bg-background"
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
                          {m.anexo && <AnexoPdfChat anexo={m.anexo} escuro={m.autor === "equipe"} />}
                          {m.texto}
                          <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] opacity-70">
                            {diaHora(m.created_at)}
                            {m.autor === "equipe" && (
                              <svg
                                viewBox="0 0 18 10"
                                className={`h-2.5 w-4 ${m.lida_paciente ? "text-sky-300" : "text-current opacity-60"}`}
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
                    <div className="shrink-0 border-t border-border bg-background p-4 text-center text-sm text-muted-foreground">
                      Atendimento finalizado. Se o paciente pedir de novo na conta, volta para a fila.
                    </div>
                  ) : !atual.operador_codigo ? (
                    <div className="shrink-0 border-t border-border bg-background p-4 text-center">
                      <p className="mb-3 text-sm text-muted-foreground">
                        Na fila. Ao pegar, some da lista dos outros operadores.
                      </p>
                      <button
                        type="button"
                        onClick={() => void pegar()}
                        className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground"
                      >
                        Pegar chat
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void enviar(e)}
                      className="flex shrink-0 gap-2 border-t border-border bg-background px-3 py-3"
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
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-primary"
                      >
                        <Camera className="size-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => pdfRef.current?.click()}
                        aria-label="Enviar PDF"
                        title="Enviar PDF"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-primary"
                      >
                        <Paperclip className="size-5" />
                      </button>
                      <input
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder="Mensagem"
                        className="min-h-11 flex-1 rounded-full border border-border bg-surface px-4 py-2.5 text-[15px] outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        aria-label="Enviar"
                        className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground"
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
