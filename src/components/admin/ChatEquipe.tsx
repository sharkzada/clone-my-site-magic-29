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

const hora = (d: string) =>
  new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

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

  const fotoRef = useRef<HTMLInputElement>(null);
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
      const c = await listarConversas();
      setConversas(c);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível pegar o chat.");
    }
  }

  return (
    <>
      <div className="mt-6">
        <AvisoNotificacoes texto="Ative as notificações para o sistema apitar quando um paciente entrar na fila ou mandar mensagem." />
      </div>
      <div className="mt-3 grid h-[720px] overflow-hidden rounded-2xl bg-background shadow-sm md:grid-cols-[300px_1fr]">
        <aside className={`overflow-y-auto border-r border-border ${ativa ? "hidden md:block" : ""}`}>
          <p className="border-b border-border px-4 py-3 font-bold">Conversas</p>
          {erro && <p className="p-4 text-sm text-destructive">{erro}</p>}
          {!erro && conversas.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
          )}
          {conversas.map((c) => (
            <div
              key={c.id}
              role="button"
              tabIndex={0}
              onClick={() => setAtiva(c.id)}
              onKeyDown={(e) => e.key === "Enter" && setAtiva(c.id)}
              className={`flex w-full cursor-pointer items-start gap-3 border-b border-border px-4 py-3 text-left ${ativa === c.id ? "bg-surface" : ""}`}
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {c.nome.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="mr-auto truncate font-semibold">{c.nome}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.canal === "suporte"
                        ? "bg-deep text-deep-foreground"
                        : c.canal === "encaminhamento"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-primary/15 text-primary"
                    }`}
                  >
                    {c.canal === "suporte"
                      ? "🛟 Suporte"
                      : c.canal === "encaminhamento"
                        ? "🩺 Encaminhamento"
                        : "📋 Atestado"}
                  </span>
                  {c.personalizado && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-foreground">
                      ⭐ Personalizado
                    </span>
                  )}
                  {c.aguardando && (
                    <span className="animate-pulse rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">
                      Na fila
                    </span>
                  )}
                  <span className="text-[10px] text-muted-foreground">{hora(c.ultima_mensagem_em)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="mr-auto truncate text-xs text-muted-foreground">{c.ultima}</span>
                  {c.nao_lidas > 0 && (
                    <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                      {c.nao_lidas}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {c.operador_codigo ? c.operador_codigo : "Livre"}
                  </span>
                  {!c.operador_codigo && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void pegar(c.id);
                      }}
                      className="rounded-full bg-primary px-3 py-1 text-[10px] font-bold text-primary-foreground"
                    >
                      Pegar chat
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </aside>
        <section className={`flex min-h-0 flex-col ${ativa ? "" : "hidden md:flex"}`}>
          {!atual ? (
            <p className="m-auto text-sm text-muted-foreground">Selecione uma conversa.</p>
          ) : (
            <>
              <div className="flex items-center gap-3 bg-deep px-4 py-3 text-deep-foreground">
                <button className="md:hidden" onClick={() => setAtiva(null)}>
                  ←
                </button>
                <span className="font-semibold">{atual.nome}</span>
                {atual.operador_codigo && (
                  <span className="text-xs opacity-80">operador {atual.operador_codigo}</span>
                )}
              </div>

              {ehEncaminhamento && (
                <div className="grid grid-cols-2 gap-1 border-b border-border bg-background p-1.5">
                  <button
                    type="button"
                    onClick={() => setAbaPainel("chat")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      abaPainel === "chat"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <MessageCircle className="size-3.5" /> Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaPainel("documento")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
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
                <div className="min-h-0 flex-1 overflow-y-auto bg-surface">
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
                  <div className="flex-1 space-y-2 overflow-y-auto bg-surface px-4 py-4">
                    {msgs.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.autor === "equipe" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm shadow-sm ${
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
                                className="max-h-64 w-full rounded-xl object-cover"
                              />
                            </a>
                          )}
                          {m.texto}
                          <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] opacity-70">
                            {hora(m.created_at)}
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
                    <div className="border-t border-border p-4 text-center">
                      <p className="mb-3 text-sm text-muted-foreground">
                        Esta conversa está livre. Ao pegar o chat, ela some da lista dos outros
                        operadores.
                      </p>
                      <button
                        onClick={() => void pegar()}
                        className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground"
                      >
                        Pegar chat
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void enviar(e)}
                      className="flex gap-2 border-t border-border p-2"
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
                        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-primary"
                      >
                        <Camera className="size-4" />
                      </button>
                      <input
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder="Responder ao paciente"
                        className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-primary"
                      />
                      <button
                        aria-label="Enviar"
                        className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      >
                        <Send className="size-4" />
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
