import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Download,
  Home,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { bip, bipAlarme, bipCash, pedirPermissao, permissaoNotificacao, TITULOS_NOTIF } from "@/lib/notificar";
import {
  aoMudarPromptInstalar,
  appNaTelaInicial,
  capturarInstallPrompt,
  dispararInstalarApp,
  eAndroid,
  eIos,
  temPromptInstalar,
} from "@/lib/pwa-instalar";
import { MARCA } from "@/components/site/BrandLogo";

const CHAVE = "validdoc_guia_app_v1";

const EXEMPLOS: { titulo: string; corpo: string; som: "alarme" | "cash" }[] = [
  { titulo: TITULOS_NOTIF.vendaLink, corpo: "Alguém comprou pelo seu link · +R$ 15,00 no saldo", som: "cash" },
  { titulo: TITULOS_NOTIF.saqueSolicitado, corpo: "Seu pedido de Pix está em análise", som: "alarme" },
  { titulo: TITULOS_NOTIF.saquePago, corpo: "O valor já caiu na sua chave Pix", som: "cash" },
  { titulo: TITULOS_NOTIF.indicadoCadastro, corpo: "Novo indicado criou conta com o seu convite", som: "alarme" },
];

function jaFechou() {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

function marcarFechou() {
  try {
    localStorage.setItem(CHAVE, "1");
  } catch {
    /* ignore */
  }
}

export function GuiaAppTelaInicial({
  forcar = false,
  soModal = false,
  onFecharModal,
}: {
  /** Mostra o card mesmo se a pessoa já tinha dispensado. */
  forcar?: boolean;
  /** Só o passo a passo (sem card). */
  soModal?: boolean;
  onFecharModal?: () => void;
}) {
  const [instalado, setInstalado] = useState(false);
  const [podeInstalar, setPodeInstalar] = useState(false);
  const [perm, setPerm] = useState<string>("default");
  const [modal, setModal] = useState(soModal);
  const [oculto, setOculto] = useState(true);
  const ios = eIos();
  const android = eAndroid();

  useEffect(() => {
    setInstalado(appNaTelaInicial());
    setPerm(permissaoNotificacao());
    setOculto(jaFechou() && !forcar);
    if (soModal) setModal(true);
    const off = capturarInstallPrompt();
    setPodeInstalar(temPromptInstalar());
    const off2 = aoMudarPromptInstalar(() => setPodeInstalar(temPromptInstalar()));
    return () => {
      off();
      off2();
    };
  }, [forcar, soModal]);

  if (!soModal && oculto && !modal && !forcar) return null;
  if (!soModal && instalado && perm === "granted" && !forcar && !modal) return null;

  async function ativarNotif() {
    const p = await pedirPermissao();
    setPerm(p);
    if (p === "granted") bip();
  }

  async function instalar() {
    const ok = await dispararInstalarApp();
    if (ok) setInstalado(true);
    setPodeInstalar(temPromptInstalar());
  }

  function fecharModal() {
    setModal(false);
    onFecharModal?.();
  }

  return (
    <>
      {!soModal && !oculto && (
        <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white">
              <Smartphone className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-teal-950">
                Adicionar à área de trabalho
              </p>
              <p className="mt-1 text-[12px] leading-snug text-slate-600">
                Autorize e fixe o ícone na tela inicial. Aí o {MARCA.nome} abre como app e avisa
                quando o documento ficar pronto, e também vendas/saques se você indicar.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {podeInstalar && (
                  <button
                    type="button"
                    onClick={() => void instalar()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Download className="size-3.5" /> Autorizar e instalar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModal(true)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold ${
                    podeInstalar
                      ? "border border-teal-300 bg-white text-teal-800"
                      : "bg-teal-700 text-white"
                  }`}
                >
                  <Home className="size-3.5" /> Ver passo a passo
                </button>
                {perm !== "granted" && perm !== "indisponivel" && perm !== "denied" && (
                  <button
                    type="button"
                    onClick={() => void ativarNotif()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-white px-3.5 py-2 text-xs font-bold text-teal-800"
                  >
                    <Bell className="size-3.5" /> Ativar notificações
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    marcarFechou();
                    setOculto(true);
                  }}
                  className="text-xs font-medium text-slate-400 underline"
                >
                  Agora não
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {modal && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/50 p-3 sm:items-center">
          <div
            role="dialog"
            aria-modal
            aria-labelledby="guia-app-titulo"
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white shadow-2xl"
          >
            <div className="sticky top-0 flex items-center gap-2 border-b border-slate-100 bg-white px-4 py-3">
              <Smartphone className="size-5 text-teal-700" />
              <h2 id="guia-app-titulo" className="mr-auto text-base font-extrabold text-slate-900">
                App na tela inicial
              </h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={fecharModal}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4 px-4 py-4">
              <p className="text-sm leading-relaxed text-slate-600">
                Com o <b>{MARCA.nome}</b> na tela inicial, o celular trata como aplicativo: as
                notificações sobem na bandeja (igual WhatsApp) quando alguém compra pelo seu link ou
                quando o saque anda.
              </p>

              {/* Exemplos de notificação */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Exemplos que você vai receber
                </p>
                {EXEMPLOS.map((ex) => (
                  <button
                    key={ex.titulo}
                    type="button"
                    onClick={() => (ex.som === "cash" ? bipCash() : bipAlarme())}
                    className="flex w-full gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-left transition active:scale-[0.99]"
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-[10px] font-bold text-white">
                      VD
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-slate-900">{ex.titulo}</p>
                      <p className="text-[11px] leading-snug text-slate-500">{ex.corpo}</p>
                      <p className="mt-0.5 text-[10px] font-medium text-teal-700">
                        Toque para ouvir o som {ex.som === "cash" ? "💰 cash" : "🔔 alarme"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <ol className="space-y-3">
                <li className="rounded-2xl bg-teal-50 p-3.5">
                  <p className="flex items-center gap-2 text-sm font-bold text-teal-950">
                    <span className="flex size-6 items-center justify-center rounded-full bg-teal-700 text-[11px] text-white">
                      1
                    </span>
                    Adicionar à tela inicial
                  </p>
                  {ios ? (
                    <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-teal-900/90">
                      <li className="flex gap-2">
                        <Share className="mt-0.5 size-4 shrink-0" />
                        No Safari, toque em <b>Compartilhar</b> (quadrado com seta).
                      </li>
                      <li className="flex gap-2">
                        <Home className="mt-0.5 size-4 shrink-0" />
                        Role e toque em <b>Adicionar à Tela de Início</b> → Adicionar.
                      </li>
                    </ul>
                  ) : android ? (
                    <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-teal-900/90">
                      <li>
                        No Chrome, toque nos <b>⋮</b> (menu) → <b>Adicionar à tela inicial</b> ou{" "}
                        <b>Instalar app</b>.
                      </li>
                      {podeInstalar && (
                        <li>
                          <button
                            type="button"
                            onClick={() => void instalar()}
                            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            <Download className="size-3.5" /> Instalar agora
                          </button>
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[13px] text-teal-900/90">
                      No Chrome/Edge do computador: menu → <b>Instalar {MARCA.nome}</b>. No celular,
                      abra este link no Safari (iPhone) ou Chrome (Android).
                    </p>
                  )}
                  {instalado && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                      <Check className="size-3.5" /> App já está em modo tela inicial neste aparelho.
                    </p>
                  )}
                </li>

                <li className="rounded-2xl bg-amber-50 p-3.5">
                  <p className="flex items-center gap-2 text-sm font-bold text-amber-950">
                    <span className="flex size-6 items-center justify-center rounded-full bg-amber-600 text-[11px] text-white">
                      2
                    </span>
                    Ativar notificações
                  </p>
                  <p className="mt-2 text-[13px] leading-snug text-amber-950/90">
                    Abra o ícone na tela inicial (não pelo navegador) e permita notificações quando o
                    celular pedir — ou toque no botão abaixo.
                  </p>
                  {perm === "granted" ? (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                      <Check className="size-3.5" /> Notificações ativas neste aparelho.
                    </p>
                  ) : perm === "denied" ? (
                    <p className="mt-2 text-xs text-amber-900">
                      Bloqueadas nas configurações do celular. Em Ajustes → {MARCA.nome} →
                      Notificações → permitir.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void ativarNotif()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      <Bell className="size-3.5" /> Permitir notificações
                    </button>
                  )}
                </li>

                <li className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span className="flex size-6 items-center justify-center rounded-full bg-slate-800 text-[11px] text-white">
                      3
                    </span>
                    Pronto — acompanhe as vendas
                  </p>
                  <p className="mt-2 text-[13px] leading-snug text-slate-600">
                    Compartilhe seu link de indicação. Quando alguém comprar, o celular mostra{" "}
                    <b>{TITULOS_NOTIF.vendaLink}</b>. Saques pedem e confirmam com{" "}
                    <b>{TITULOS_NOTIF.saqueSolicitado}</b> / <b>{TITULOS_NOTIF.saquePago}</b>.
                  </p>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  marcarFechou();
                  setOculto(true);
                  fecharModal();
                }}
                className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Botão curto pra reabrir o guia (ex.: área do afiliado). */
export function BotaoGuiaApp({ className = "" }: { className?: string }) {
  const [abrir, setAbrir] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbrir(true)}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 underline ${className}`}
      >
        <Smartphone className="size-3.5" /> Como receber aviso de vendas no celular
      </button>
      {abrir && <GuiaAppTelaInicial soModal onFecharModal={() => setAbrir(false)} />}
    </>
  );
}
