/** Som de notificação estilo WhatsApp: dois tons descendentes, alto e repetido. */
export function bip() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    // Padrão "din-don" do WhatsApp: nota alta caindo para nota grave, repetido 2x
    const padrao: Array<[number, number, number]> = [
      // [tempo inicial (s), frequência (Hz), duração (s)]
      [0.0, 1318.5, 0.16],   // E6
      [0.14, 987.77, 0.28],  // B5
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
      g.gain.exponentialRampToValueAtTime(0.7, inicio + 0.015); // volume alto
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

/** Apita e mostra notificação do navegador (quando permitido). */
export function notificar(titulo: string, corpo: string) {
  bip();
  if (notificacoesSuportadas() && Notification.permission === "granted") {
    try {
      new Notification(titulo, { body: corpo, icon: "/favicon.png" });
    } catch {
      /* alguns celulares só permitem via service worker */
    }
  }
}
