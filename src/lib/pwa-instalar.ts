/** Detecta iOS / Android e se o app já está na tela inicial (standalone). */

export function eIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function eAndroid() {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

/** Celular / tablet (inclui viewport estreito). */
export function eCelular() {
  if (typeof window === "undefined") return false;
  return eIos() || eAndroid() || window.matchMedia("(max-width: 820px)").matches;
}

/** Já aberto como app (ícone na tela inicial). */
export function appNaTelaInicial() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    nav.standalone === true
  );
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
const ouvintes = new Set<() => void>();
let capturando = false;

export function capturarInstallPrompt() {
  if (typeof window === "undefined") return () => {};
  if (capturando) {
    return () => {};
  }
  capturando = true;
  const onPrompt = (e: Event) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    ouvintes.forEach((fn) => fn());
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  return () => {
    capturando = false;
    window.removeEventListener("beforeinstallprompt", onPrompt);
  };
}

export function temPromptInstalar() {
  return deferred != null;
}

export function aoMudarPromptInstalar(fn: () => void) {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

export async function dispararInstalarApp() {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  ouvintes.forEach((fn) => fn());
  return outcome === "accepted";
}

/** Registra o SW (necessário para o Chrome oferecer “Instalar app”). */
export async function registrarServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    return true;
  } catch {
    return false;
  }
}

/** Chama cedo no app: SW + captura do evento de instalação. */
export function iniciarPwa() {
  if (typeof window === "undefined") return () => {};
  const off = capturarInstallPrompt();
  void registrarServiceWorker();
  return off;
}
