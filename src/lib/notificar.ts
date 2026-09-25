/** Som curto de aviso (sem arquivo externo). */
export function bip() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.22].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(() => void ctx.close(), 800);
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
