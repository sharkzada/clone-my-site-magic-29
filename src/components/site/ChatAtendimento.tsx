import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Camera, FileText, Headset, MessageCircle, Send, Sparkles as Estrela, X } from "lucide-react";
import { notificar } from "@/lib/notificar";
import { comprimirImagem } from "@/lib/imagem-chat";
import { AvisoNotificacoes } from "./AvisoNotificacoes";
import { supabase } from "@/integrations/supabase/client";
import { chatPaciente, type MensagemChat } from "@/lib/chat.functions";

const CHAVE_TOKEN = "validdoc_chat_token";
const CHAVE_OP = "validdoc_op";
const CHAVE_ATIVO = "validdoc_chat_ativo";

type Bot = { id: string; texto: string; acao?: "formulario" | "atendente" };

/** Abre o chat de qualquer lugar do site, opcionalmente com uma mensagem pronta. */
export function abrirChat(opts: { mensagem?: string; operador?: string } = {}) {
  if (opts.operador) localStorage.setItem(CHAVE_OP, opts.operador);
  window.dispatchEvent(new CustomEvent("abrir-chat", { detail: opts }));
}

function token() {
  let t = localStorage.getItem(CHAVE_TOKEN);
  if (!t) {
    t = crypto.randomUUID() + crypto.randomUUID();
    localStorage.setItem(CHAVE_TOKEN, t);
  }
  return t;
}

const hora = (d: string) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function ChatAtendimento({ embutido = false }: { embutido?: boolean }) {
  const caminho = useRouterState({ select: (s) => s.location.pathname });
  const [aberto, setAberto] = useState(embutido);
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [operador, setOperador] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aguardando, setAguardando] = useState(false);
  const [bot, setBot] = useState<Bot[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const fim = useRef<HTMLDivElement>(null);
  const ultimaEquipe = useRef<string | null | undefined>(undefined);
  const abertoRef = useRef(aberto);
  abertoRef.current = aberto;

  const chamar = useCallback(async (t?: string, atendente = false, imagem?: string) => {
    const { data } = await supabase.auth.getSession();
    const r = await chatPaciente({
      data: {
        token: token(),
        jwt: data.session?.access_token ?? "",
        operador: localStorage.getItem(CHAVE_OP) ?? "",
        texto: t ?? "",
        atendente,
        imagem: imagem ?? "",
      },
    });
    if (t || atendente || imagem) localStorage.setItem(CHAVE_ATIVO, "1");
    const equipe = r.mensagens.filter((m) => m.autor === "equipe");
    const ultima = equipe[equipe.length - 1]?.id ?? null;
    if (ultimaEquipe.current !== undefined && ultima && ultima !== ultimaEquipe.current) {
      const nova = equipe[equipe.length - 1]!;
      if (!abertoRef.current || document.hidden) {
        notificar(nova.autor_nome || "Atendimento ValidDoc", nova.texto.slice(0, 120) || "📷 Foto");
      }
      if (!abertoRef.current) setNaoLidas((n) => n + 1);
    }
    ultimaEquipe.current = ultima;
    setMsgs(r.mensagens);
    setOperador(r.operador);
    setAguardando(r.aguardando);
  }, []);

  const falarComAtendente = useCallback(async () => {
    setEnviando(true);
    try {
      await chamar(aguardando ? undefined : "Quero falar com um atendente.", true);
      setBot((b) => [
        ...b,
        {
          id: crypto.randomUUID(),
          texto:
            "Pronto! Você entrou na fila de atendimento. 🔔 Um atendente já foi avisado e vai responder aqui mesmo em instantes. Ative as notificações para não perder a resposta.",
        },
      ]);
    } finally {
      setEnviando(false);
    }
  }, [chamar, aguardando]);

  function opcao(tipo: "fazer" | "atendente" | "personalizado") {
    if (tipo === "atendente") return void falarComAtendente();
    if (tipo === "fazer") {
      setBot((b) => [
        ...b,
        { id: crypto.randomUUID(), texto: "Fazer meu atestado!" + "\u0000" },
        {
          id: crypto.randomUUID(),
          texto:
            "Ótimo! É rapidinho: preencha o formulário, pague o Pix e receba o atestado assinado na hora, direto na sua conta. Sem precisar falar com ninguém.",
          acao: "formulario",
        },
      ]);
    } else {
      setBot((b) => [
        ...b,
        { id: crypto.randomUUID(), texto: "Atestado personalizado!" + "\u0000" },
        {
          id: crypto.randomUUID(),
          texto:
            "Fazemos atestado personalizado: hospital, logo e textos do jeito que você precisa. Um atendente monta com você e envia direto para a sua conta.",
          acao: "atendente",
        },
      ]);
    }
  }

  const enviar = useCallback(
    async (t: string) => {
      if (!t.trim()) return;
      setEnviando(true);
      try {
        await chamar(t);
        setTexto("");
      } finally {
        setEnviando(false);
      }
    },
    [chamar],
  );

  const fotoRef = useRef<HTMLInputElement>(null);
  async function enviarFoto(f: File | undefined) {
    if (!f) return;
    setEnviando(true);
    try {
      await chamar(texto.trim() || undefined, false, await comprimirImagem(f));
      setTexto("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      setEnviando(false);
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }

  // Assim que o atendente responde, somem as mensagens automáticas e a conversa segue normal.
  const atendido = msgs.some((m) => m.autor === "equipe");

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ mensagem?: string }>).detail ?? {};
      setAberto(true);
      if (d.mensagem) void enviar(d.mensagem);
    };
    window.addEventListener("abrir-chat", h);
    return () => window.removeEventListener("abrir-chat", h);
  }, [enviar]);

  useEffect(() => {
    if (aberto) setNaoLidas(0);
    const ativo = aberto || embutido || localStorage.getItem(CHAVE_ATIVO) === "1";
    if (!ativo) return;
    void chamar().catch(() => {});
    const id = setInterval(() => void chamar().catch(() => {}), aberto ? 4000 : 15000);
    return () => clearInterval(id);
  }, [aberto, embutido, chamar]);

  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [msgs.length, bot.length, aberto]);

  if (!embutido && (caminho.startsWith("/pipa") || caminho.startsWith("/minha-conta"))) return null;

  const painel = (
    <div className={`flex flex-col overflow-hidden bg-background ${embutido ? "h-[520px] rounded-3xl shadow-sm" : "h-[min(560px,80vh)] w-[min(380px,calc(100vw-2rem))] rounded-3xl shadow-2xl"}`}>
      <div className="flex items-center gap-3 bg-deep px-4 py-3 text-deep-foreground">
        <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {(operador ?? "A").slice(0, 1).toUpperCase()}
        </div>
        <div className="mr-auto leading-tight">
          <p className="font-semibold">{operador ?? "Atendimento ValidDoc"}</p>
          <p className="text-xs opacity-80">{aguardando ? "você está na fila · aguarde o atendente" : "online · responde em minutos"}</p>
        </div>
        {!embutido && (
          <button onClick={() => setAberto(false)} aria-label="Fechar chat">
            <X className="size-5" />
          </button>
        )}
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto bg-surface px-3 py-4">
        <div className="mx-auto w-fit rounded-lg bg-gold/20 px-3 py-1 text-center text-[11px] text-foreground">
          Mensagens do atendimento oficial ValidDoc
        </div>
        {msgs.length === 0 && (
          <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-background px-3 py-2 text-sm shadow-sm">
            Olá! 👋 Como posso te ajudar com seu atestado?
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.autor === "paciente" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm shadow-sm ${
                m.autor === "paciente"
                  ? "rounded-tr-sm bg-primary text-primary-foreground"
                  : "rounded-tl-sm bg-background text-foreground"
              }`}
            >
{m.imagem && (
                <a href={m.imagem} target="_blank" rel="noreferrer" className="mb-1 block">
                  <img src={m.imagem} alt="Foto enviada" className="max-h-64 w-full rounded-xl object-cover" />
                </a>
              )}
              {m.texto}
              <span className="ml-2 align-bottom text-[10px] opacity-70">{hora(m.created_at)}</span>
            </div>
          </div>
        ))}
        {!atendido && bot.map((b) =>
          b.texto.endsWith("\u0000") ? (
            <div key={b.id} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-sm text-primary-foreground shadow-sm">
                {b.texto.slice(0, -1)}
              </div>
            </div>
          ) : (
            <div key={b.id} className="max-w-[85%] rounded-2xl rounded-tl-sm bg-background px-3 py-2 text-sm shadow-sm">
              {b.texto}
              {b.acao === "formulario" &&
                (operador ? (
                  <Link
                    to="/consultar/$codigo"
                    params={{ codigo: operador }}
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Preencher meu atestado agora
                  </Link>
                ) : (
                  <Link
                    to="/solicitar-atestado"
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Preencher meu atestado agora
                  </Link>
                ))}
              {b.acao === "atendente" && (
                <button
                  onClick={() => void falarComAtendente()}
                  className="mt-2 block w-full rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Falar com atendente agora
                </button>
              )}
            </div>
          ),
        )}
        <div ref={fim} />
      </div>
      {!atendido && <div className="flex flex-wrap gap-1.5 border-t border-border bg-background px-2 pt-2">
        <button onClick={() => opcao("fazer")} className="flex shrink-0 items-center gap-1 rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary">
          <FileText className="size-3.5" /> Fazer meu atestado!
        </button>
        <button onClick={() => opcao("atendente")} disabled={enviando} className="flex shrink-0 items-center gap-1 rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-50">
          <Headset className="size-3.5" /> Falar com atendente!
        </button>
        <button onClick={() => opcao("personalizado")} className="flex shrink-0 items-center gap-1 rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary">
          <Estrela className="size-3.5" /> Atestado personalizado!
        </button>
      </div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(texto);
        }}
        className="flex gap-2 bg-background p-2"
      >
        <input ref={fotoRef} type="file" accept="image/*" className="hidden" onChange={(e) => void enviarFoto(e.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fotoRef.current?.click()}
          disabled={enviando}
          aria-label="Enviar foto"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-primary disabled:opacity-40"
        >
          <Camera className="size-4" />
        </button>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Digite uma mensagem"
          className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-primary"
        />
        <button
          disabled={enviando || !texto.trim()}
          aria-label="Enviar"
          className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
      </form>
    </div>
  );

  if (embutido)
    return (
      <div className="space-y-3">
        <AvisoNotificacoes />
        {painel}
      </div>
    );
  return (
    <div className="fixed bottom-6 right-6 z-[80] flex flex-col items-end gap-3">
      {aberto && painel}
      {!aberto && (
        <button
          onClick={() => setAberto(true)}
          aria-label="Abrir chat de atendimento"
          className="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl transition-transform hover:scale-110"
        >
          <MessageCircle className="size-8" />
          {naoLidas > 0 && (
            <span className="absolute -right-1 -top-1 flex min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
              {naoLidas}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
