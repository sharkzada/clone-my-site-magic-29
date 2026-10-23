/** Som de notificação estilo WhatsApp: dois tons descendentes, alto e repetido. */
export function bip() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const padrao: Array<[number, number, number]> = [
      [0.0, 1318.5, 0.16],
      [0.14, 987.77, 0.28],
      [0.55, 1318.5, 0.16],
      [0.69, 987.77, 0.32],
    ];
    for (const [t, freq, dur] of padrao) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      const inicio = ctx.currentTime + t;
      g.gain.setValueAtTime(0.0001, inicio);
      g.gain.exponentialRampToValueAtTime(0.7, inicio + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
      o.connect(g).connect(ctx.destination);
      o.start(inicio);
      o.stop(inicio + dur + 0.05);
    }
    setTimeout(() => void ctx.close(), 2000);
  } catch {
    /* navegador sem áudio */
  }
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
export function notificar(titulo: string, corpo: string, opts?: { tag?: string }) {
  bip();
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
    { tag: "venda-link" },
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
    { tag: "saque-pago" },
  );
}

export function notificarSaqueRecusado(valor: number) {
  notificar(
    TITULOS_NOTIF.saqueRecusado,
    `O saque de R$ ${valor.toFixed(2).replace(".", ",")} foi recusado e o valor voltou pro saldo.`,
    { tag: "saque-recusado" },
  );
}
