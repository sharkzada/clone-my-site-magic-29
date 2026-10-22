import { comprimirImagem } from "@/lib/imagem-chat";
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, MessageCircle, Send } from "lucide-react";
import { AvisoNotificacoes } from "@/components/site/AvisoNotificacoes";
import { EditorDocumentoEncaminhamento } from "@/components/admin/EditorDocumentoEncaminhamento";
import {
  assumirConversa,
  listarConversas,
  mensagensEquipe,
  type ConversaResumo,
  type MensagemChat,
} from "@/lib/chat.functions";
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

export function ChatEquipe() {
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [ativa, setAtiva] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [abaPainel, setAbaPainel] = useState<"chat" | "documento">("chat");
  const [doc, setDoc] = useState<Encaminhamento | null>(null);
  const [docErro, setDocErro] = useState("");
  const [docCarregando, setDocCarregando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const fotoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const carregar = () =>
      listarConversas()
        .then((c) => {
          setConversas(c);
          setErro("");
        })
        .catch((e) => setErro((e as Error).message));
    void carregar();
    const id = setInterval(carregar, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ativa) return;
    const carregar = () => mensagensEquipe({ data: { conversaId: ativa } }).then((r) => setMsgs(r.mensagens));
    void carregar();
    const id = setInterval(carregar, 4000);
    return () => clearInterval(id);
  }, [ativa]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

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
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!ativa || !texto.trim()) return;
    const r = await mensagensEquipe({ data: { conversaId: ativa, texto } });
    setMsgs(r.mensagens);
    setTexto("");
  }

  async function pegar(id?: string) {
    const alvo = id ?? ativa;
    if (!alvo) return;
    try {
      await assumirConversa({ data: { conversaId: alvo } });
      setAtiva(alvo);
      setConversas(await listarConversas());
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível pegar o chat.");
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <AvisoNotificacoes texto="Ative as notificações para o sistema apitar quando um paciente entrar na fila ou mandar mensagem." />

      {/* Painel estilo WhatsApp: quase tela cheia */}
      <div className="grid h-[calc(100dvh-7.5rem)] min-h-[560px] overflow-hidden rounded-2xl border border-border bg-background shadow-sm md:grid-cols-[340px_1fr]">
        <aside className={`flex min-h-0 flex-col border-r border-border ${ativa ? "hidden md:flex" : "flex"}`}>
          <div className="shrink-0 border-b border-border bg-deep px-4 py-3 text-deep-foreground">
            <p className="font-bold">Conversas</p>
            <p className="text-[11px] opacity-80">{conversas.length} na lista</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {erro && <p className="p-4 text-sm text-destructive">{erro}</p>}
            {!erro && conversas.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
            )}
            {conversas.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAtiva(c.id)}
                className={`flex w-full items-center gap-3 border-b border-border/70 px-3 py-3 text-left transition-colors hover:bg-surface ${
                  ativa === c.id ? "bg-primary/10" : ""
                }`}
              >
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                  {c.nome.slice(0, 1).toUpperCase()}
                  {c.aguardando && (
                    <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-destructive ring-2 ring-background" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-semibold">{c.nome}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                      {horaCurta(c.ultima_mensagem_em)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[12px] text-muted-foreground">
                      {c.ultima || "—"}
                    </span>
                    {c.nao_lidas > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                        {c.nao_lidas}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground/80">
                    {rotuloCanal(c.canal)}
                    {c.personalizado ? " · Personalizado" : ""}
                    {c.aguardando ? " · Na fila" : c.operador_codigo ? ` · ${c.operador_codigo}` : " · Livre"}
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
              <p className="font-semibold text-foreground">Atendimento ValidDoc</p>
              <p className="mt-1">Selecione uma conversa à esquerda para começar — tela ampla como no WhatsApp.</p>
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
                    {atual.aguardando ? " · na fila" : ""}
                  </p>
                </div>
                {!atual.operador_codigo && (
                  <button
                    type="button"
                    onClick={() => void pegar()}
                    className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
                  >
                    Pegar chat
                  </button>
                )}
              </div>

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

                  {!atual.operador_codigo ? (
                    <div className="shrink-0 border-t border-border bg-background p-4 text-center">
                      <p className="mb-3 text-sm text-muted-foreground">
                        Conversa livre. Ao pegar, some da lista dos outros operadores.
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
                      <button
                        type="button"
                        onClick={() => fotoRef.current?.click()}
                        aria-label="Enviar foto"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-primary"
                      >
                        <Camera className="size-5" />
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
