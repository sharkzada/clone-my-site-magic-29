type SomNotif = "alarme" | "cash";

function audioCtx(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    return new Ctx();
  } catch {
    return null;
  }
}

/** Nota com envelope; `slide` sobe/desce a frequência (ex.: cha-ching). */
function nota(
  ctx: AudioContext,
  t: number,
  freq: number,
  dur: number,
  opts?: { type?: OscillatorType; vol?: number; slide?: number },
) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opts?.type ?? "sine";
  const inicio = ctx.currentTime + t;
  const vol = opts?.vol ?? 0.65;
  o.frequency.setValueAtTime(freq, inicio);
  if (opts?.slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + opts.slide), inicio + dur);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(ctx.destination);
  o.start(inicio);
  o.stop(inicio + dur + 0.04);
}

/** Ruído curto — impacto de moeda / caixa. */
function ruido(ctx: AudioContext, t: number, dur: number, vol = 0.35) {
  const n = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 4200;
  f.Q.value = 1.2;
  src.buffer = buf;
  const inicio = ctx.currentTime + t;
  g.gain.setValueAtTime(vol, inicio);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(inicio);
  src.stop(inicio + dur + 0.02);
}

/** Alarme insistente — toque a cada notificação do sistema. */
export function bipAlarme() {
  const ctx = audioCtx();
  if (!ctx) return;
  try {
    // Três rajadas de bip-bip (estilo alarme de celular).
    const bipes: Array<[number, number, number]> = [
      [0.0, 1046.5, 0.11],
      [0.14, 1046.5, 0.11],
      [0.38, 1174.7, 0.11],
      [0.52, 1174.7, 0.11],
      [0.76, 1318.5, 0.14],
      [0.92, 1318.5, 0.18],
    ];
    for (const [t, f, d] of bipes) nota(ctx, t, f, d, { type: "square", vol: 0.55 });
    setTimeout(() => void ctx.close(), 1800);
  } catch {
    try {
      void ctx.close();
    } catch {
      /* ignore */
    }
  }
}

/** Som de dinheiro / caixa registradora — vendas pelo link. */
export function bipCash() {
  const ctx = audioCtx();
  if (!ctx) return;
  try {
    // Impacto de moeda + “cha-ching”.
    ruido(ctx, 0, 0.06, 0.4);
    nota(ctx, 0.02, 2093, 0.12, { type: "triangle", vol: 0.7 });
    nota(ctx, 0.08, 2794, 0.1, { type: "sine", vol: 0.45 });
    ruido(ctx, 0.22, 0.05, 0.28);
    nota(ctx, 0.24, 1568, 0.22, { type: "triangle", vol: 0.65, slide: -400 });
    nota(ctx, 0.28, 2093, 0.28, { type: "sine", vol: 0.5, slide: -600 });
    nota(ctx, 0.32, 1318.5, 0.35, { type: "triangle", vol: 0.4 });
    setTimeout(() => void ctx.close(), 1200);
  } catch {
    try {
      void ctx.close();
    } catch {
      /* ignore */
    }
  }
}

/** Compat: alarme padrão. */
export function bip() {
  bipAlarme();
}

export function notificacoesSuportadas() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function permissaoNotificacao(): NotificationPermission | "indisponivel" {
  return notificacoesSuportadas() ? Notification.permission : "indisponivel";
}

export async function pedirPermissao() {
  if (!notificacoesSuportadas()) return "indisponivel" as const;
  return Notification.requestPermission();
}

/** Títulos prontos — aparecem na aba de notificação do celular como app. */
export const TITULOS_NOTIF = {
  vendaLink: "💰 Nova venda pelo seu link!",
  indicadoCadastro: "🎉 Alguém entrou pelo seu convite",
  saqueSolicitado: "📤 Saque solicitado",
  saquePago: "✅ Saque realizado",
  saqueRecusado: "⚠️ Saque recusado",
  atestadoPronto: "📄 Atestado disponível",
  pagamentoOk: "💳 Pagamento confirmado",
  chatNovaMsg: "💬 Nova mensagem no atendimento",
  avisoCrm: "🔔 Novo aviso",
} as const;

/** Apita e mostra notificação do navegador / app na tela inicial. */
export function notificar(titulo: string, corpo: string, opts?: { tag?: string; som?: SomNotif }) {
  if (opts?.som === "cash") bipCash();
  else bipAlarme();
  if (notificacoesSuportadas() && Notification.permission === "granted") {
    try {
      new Notification(titulo, {
        body: corpo,
        icon: "/icon-192.png",
        badge: "/favicon.png",
        tag: opts?.tag,
        renotify: Boolean(opts?.tag),
      });
    } catch {
      /* alguns celulares só permitem via service worker */
    }
  }
}

export function notificarVendaLink(valor?: number, quem?: string) {
  const brl = valor != null ? ` R$ ${valor.toFixed(2).replace(".", ",")}` : "";
  const nome = quem ? ` (${quem})` : "";
  notificar(
    TITULOS_NOTIF.vendaLink,
    `Uma pessoa comprou pelo seu link${nome}${brl}. O crédito já entra no seu saldo.`,
    { tag: "venda-link", som: "cash" },
  );
}

export function notificarSaqueSolicitado(valor: number) {
  notificar(
    TITULOS_NOTIF.saqueSolicitado,
    `Pedimos o Pix de R$ ${valor.toFixed(2).replace(".", ",")}. Acompanhe o status em Saques.`,
    { tag: "saque" },
  );
}

export function notificarSaquePago(valor: number) {
  notificar(
    TITULOS_NOTIF.saquePago,
    `Seu Pix de R$ ${valor.toFixed(2).replace(".", ",")} foi enviado. Confira na sua chave.`,
    { tag: "saque-pago", som: "cash" },
  );
}

export function notificarSaqueRecusado(valor: number) {
  notificar(
    TITULOS_NOTIF.saqueRecusado,
    `O saque de R$ ${valor.toFixed(2).replace(".", ",")} foi recusado e o valor voltou pro saldo.`,
    { tag: "saque-recusado" },
  );
}
