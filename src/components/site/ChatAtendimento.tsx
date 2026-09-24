import { useCallback, useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { MessageCircle, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { chatPaciente, type MensagemChat } from "@/lib/chat.functions";

const CHAVE_TOKEN = "validdoc_chat_token";
const CHAVE_OP = "validdoc_op";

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
  const fim = useRef<HTMLDivElement>(null);

  const chamar = useCallback(async (t?: string) => {
    const { data } = await supabase.auth.getSession();
    const r = await chatPaciente({
      data: {
        token: token(),
        jwt: data.session?.access_token ?? "",
        operador: localStorage.getItem(CHAVE_OP) ?? "",
        texto: t ?? "",
      },
    });
    setMsgs(r.mensagens);
    setOperador(r.operador);
  }, []);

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
    if (!aberto) return;
    void chamar().catch(() => {});
    const id = setInterval(() => void chamar().catch(() => {}), 4000);
    return () => clearInterval(id);
  }, [aberto, chamar]);

  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [msgs.length, aberto]);

  if (!embutido && (caminho.startsWith("/pipa") || caminho.startsWith("/minha-conta"))) return null;

  const painel = (
    <div className={`flex flex-col overflow-hidden bg-background ${embutido ? "h-[520px] rounded-3xl shadow-sm" : "h-[min(560px,80vh)] w-[min(380px,calc(100vw-2rem))] rounded-3xl shadow-2xl"}`}>
      <div className="flex items-center gap-3 bg-deep px-4 py-3 text-deep-foreground">
        <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {(operador ?? "A").slice(0, 1).toUpperCase()}
        </div>
        <div className="mr-auto leading-tight">
          <p className="font-semibold">{operador ?? "Atendimento ValidDoc"}</p>
          <p className="text-xs opacity-80">online · responde em minutos</p>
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
              {m.texto}
              <span className="ml-2 align-bottom text-[10px] opacity-70">{hora(m.created_at)}</span>
            </div>
          </div>
        ))}
        <div ref={fim} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(texto);
        }}
        className="flex gap-2 border-t border-border bg-background p-2"
      >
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

  if (embutido) return painel;
  return (
    <div className="fixed bottom-6 right-6 z-[80] flex flex-col items-end gap-3">
      {aberto && painel}
      {!aberto && (
        <button
          onClick={() => setAberto(true)}
          aria-label="Abrir chat de atendimento"
          className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl transition-transform hover:scale-110"
        >
          <MessageCircle className="size-8" />
        </button>
      )}
    </div>
  );
}
