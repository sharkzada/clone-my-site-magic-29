import { useEffect, useMemo, useRef, useState } from "react";
import {
  ClipboardList,
  Gift,
  MessageCircle,
  PartyPopper,
  Smartphone,
  Stethoscope,
  Wallet,
  X,
} from "lucide-react";
import { marcarOnboardingFeito } from "@/lib/conta-cliente";
import { TITULOS_NOTIF } from "@/lib/notificar";

type Passo = {
  icone: typeof PartyPopper;
  titulo: string;
  texto: string;
  destaque?: string;
};

const PASSOS: Passo[] = [
  {
    icone: PartyPopper,
    titulo: "Bem-vindo(a) à sua conta!",
    texto:
      "Sua conta está pronta. Daqui você inicia o atendimento, acompanha no chat e acessa o retorno quando liberado.",
    destaque: "Vamos te mostrar o básico em poucos passos.",
  },
  {
    icone: Stethoscope,
    titulo: "Iniciar atendimento ou orientação",
    texto:
      "Na aba Solicitar (ou no Chat), conte seu caso. A equipe médica assume e define a melhor conduta.",
    destaque: "Profissionais com CRM ativo, foco no seu bem-estar.",
  },
  {
    icone: MessageCircle,
    titulo: "Chat e retorno do atendimento",
    texto:
      "Tudo acontece no chat: conversa com a equipe, confirmação da consulta e retorno liberado quando o fluxo concluir.",
    destaque: "Fica tudo salvo na sua conta — não se perde.",
  },
  {
    icone: ClipboardList,
    titulo: "Histórico de atendimentos",
    texto:
      "Na sua conta você reabre o histórico e acessa o retorno quando precisar — útil se a empresa ou a escola pedir de novo.",
  },
  {
    icone: Gift,
    titulo: "Indique amigos e ganhe créditos",
    texto:
      "Seu link de indicação está na conta. Quando alguém iniciar atendimento por ele, você acumula saldo pra usar ou sacar via Pix.",
  },
  {
    icone: Smartphone,
    titulo: "App na tela inicial + notificações",
    texto:
      "Adicione o app na tela inicial do celular e ative as notificações. Assim você acompanha avisos de indicação e saques na hora.",
    destaque: `${TITULOS_NOTIF.vendaLink} · ${TITULOS_NOTIF.saquePago}`,
  },
];

function soltarConfetes(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => {
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  const cores = ["#0d9488", "#14b8a6", "#f59e0b", "#ef4444", "#3b82f6", "#a855f7", "#22c55e"];
  type P = { x: number; y: number; vx: number; vy: number; w: number; h: number; cor: string; rot: number; vr: number };
  const pecas: P[] = Array.from({ length: 140 }, () => ({
    x: Math.random() * window.innerWidth,
    y: -20 - Math.random() * window.innerHeight * 0.4,
    vx: (Math.random() - 0.5) * 6,
    vy: 2 + Math.random() * 5,
    w: 6 + Math.random() * 8,
    h: 8 + Math.random() * 10,
    cor: cores[Math.floor(Math.random() * cores.length)]!,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.25,
  }));
  let vivo = true;
  let frame = 0;
  const tick = () => {
    if (!vivo) return;
    frame += 1;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const p of pecas) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.rot += p.vr;
      if (p.y > window.innerHeight + 40 && frame < 180) {
        p.y = -20;
        p.x = Math.random() * window.innerWidth;
        p.vy = 2 + Math.random() * 4;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.cor;
      ctx.globalAlpha = frame > 200 ? Math.max(0, 1 - (frame - 200) / 60) : 1;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (frame < 260) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.addEventListener("resize", resize);
  return () => {
    vivo = false;
    window.removeEventListener("resize", resize);
  };
}

export function OnboardingBoasVindas({
  nome,
  aberto,
  onFechar,
  cupomPercentual,
  cupomTitulo,
}: {
  nome?: string | null;
  aberto: boolean;
  onFechar: () => void;
  /** Se veio de campanha marketing, celebra o % já resgatado. */
  cupomPercentual?: number | null;
  cupomTitulo?: string | null;
}) {
  const [passo, setPasso] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pct = Math.max(0, Math.round(Number(cupomPercentual) || 0));
  const passos = useMemo(() => {
    if (!pct) return PASSOS;
    const primeiro: Passo = {
      icone: PartyPopper,
      titulo: `Você ganhou ${pct}% OFF! 🎉`,
      texto:
        cupomTitulo?.trim() ||
        `Seu cupom de ${pct}% já entrou na conta. Vale no próximo atendimento — o desconto aparece na hora do pagamento.`,
      destaque: `${pct}% de desconto permanente na sua conta. Pode fechar o pedido quando quiser.`,
    };
    return [primeiro, ...PASSOS.slice(1)];
  }, [pct, cupomTitulo]);
  const atual = passos[passo]!;
  const Icone = atual.icone;
  const saudacao = useMemo(() => {
    const n = (nome ?? "").trim().split(/\s+/)[0];
    return n ? `Olá, ${n}!` : "Olá!";
  }, [nome]);

  useEffect(() => {
    if (!aberto || passo !== 0) return;
    const c = canvasRef.current;
    if (!c) return;
    return soltarConfetes(c);
  }, [aberto, passo]);

  if (!aberto) return null;

  function concluir() {
    marcarOnboardingFeito();
    onFechar();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6">
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-titulo"
        className="relative z-[1] w-full max-w-md overflow-hidden rounded-3xl bg-background shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 px-5 pb-8 pt-5 text-white">
          <button
            type="button"
            onClick={concluir}
            aria-label="Fechar"
            className="absolute right-3 top-3 rounded-full bg-white/15 p-1.5 hover:bg-white/25"
          >
            <X className="size-4" />
          </button>
          <p className="text-sm font-medium text-white/85">{saudacao}</p>
          <div className="mt-4 flex size-14 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
            <Icone className="size-7" />
          </div>
          <h2 id="onboarding-titulo" className="mt-4 text-xl font-extrabold leading-snug tracking-tight">
            {atual.titulo}
          </h2>
          <div className="mt-4 flex gap-1.5">
            {passos.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full ${i <= passo ? "bg-white" : "bg-white/30"}`}
              />
            ))}
          </div>
        </div>

        <div className="px-5 py-5">
          <p className="text-[15px] leading-relaxed text-foreground/90">{atual.texto}</p>
          {atual.destaque && (
            <p className="mt-3 rounded-xl bg-teal-50 px-3.5 py-2.5 text-sm font-semibold text-teal-900">
              {atual.destaque}
            </p>
          )}

          {passo === passos.length - 1 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-muted-foreground">
              <Wallet className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>Saldo de indicação e saques ficam na área da sua conta, quando disponíveis.</span>
            </div>
          )}

          <div className="mt-6 flex gap-2">
            {passo > 0 && (
              <button
                type="button"
                onClick={() => setPasso((p) => p - 1)}
                className="rounded-xl border border-border px-4 py-3 text-sm font-semibold"
              >
                Voltar
              </button>
            )}
            {passo < passos.length - 1 ? (
              <button
                type="button"
                onClick={() => setPasso((p) => p + 1)}
                className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
              >
                Continuar
              </button>
            ) : (
              <button
                type="button"
                onClick={concluir}
                className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
              >
                Começar a usar
              </button>
            )}
          </div>
          {passo < passos.length - 1 && (
            <button
              type="button"
              onClick={concluir}
              className="mt-3 w-full text-center text-xs font-medium text-muted-foreground underline"
            >
              Pular introdução
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
