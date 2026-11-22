import { useEffect, useState } from "react";
import { Download, Home, Share, Smartphone, X } from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { pedirPermissao, permissaoNotificacao } from "@/lib/notificar";
import {
  aoMudarPromptInstalar,
  appNaTelaInicial,
  dispararInstalarApp,
  eCelular,
  eIos,
  iniciarPwa,
  temPromptInstalar,
} from "@/lib/pwa-instalar";
import { ehPaginaInstitucional } from "@/lib/pagina-institucional";
import { MARCA } from "@/components/site/BrandLogo";
import { GuiaAppTelaInicial } from "@/components/site/GuiaAppTelaInicial";

const CHAVE = "validdoc_instalar_banner_v2";

function jaDispensou() {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

function marcarDispensado() {
  try {
    localStorage.setItem(CHAVE, "1");
  } catch {
    /* ignore */
  }
}

/**
 * Banner no celular pedindo autorizar + adicionar o app à área de trabalho.
 * Android/Chrome: usa o prompt nativo quando disponível.
 * iPhone: abre o passo a passo (Compartilhar → Adicionar à Tela de Início).
 */
export function InstalarAppBanner() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [visivel, setVisivel] = useState(false);
  const [podeInstalar, setPodeInstalar] = useState(false);
  const [guia, setGuia] = useState(false);
  const [instalando, setInstalando] = useState(false);
  const ios = eIos();

  useEffect(() => {
    const offPwa = iniciarPwa();
    setPodeInstalar(temPromptInstalar());
    const offPrompt = aoMudarPromptInstalar(() => setPodeInstalar(temPromptInstalar()));

    const path = pathname.replace(/\/+$/, "") || "/";
    const ocultar =
      appNaTelaInicial() ||
      jaDispensou() ||
      !eCelular() ||
      ehPaginaInstitucional(path) ||
      path === "/pipa" ||
      path.startsWith("/convite") ||
      path.startsWith("/validar") ||
      path.startsWith("/consultar") ||
      path.startsWith("/consulta-documento");

    setVisivel(!ocultar);

    return () => {
      offPwa();
      offPrompt();
    };
  }, [pathname]);

  if (!visivel && !guia) return null;

  async function instalar() {
    setInstalando(true);
    try {
      if (podeInstalar) {
        const ok = await dispararInstalarApp();
        setPodeInstalar(temPromptInstalar());
        if (ok) {
          marcarDispensado();
          setVisivel(false);
          if (permissaoNotificacao() === "default") {
            await pedirPermissao();
          }
          return;
        }
      }
      setGuia(true);
    } finally {
      setInstalando(false);
    }
  }

  function dispensar() {
    marcarDispensado();
    setVisivel(false);
  }

  return (
    <>
      {visivel && (
        <div className="fixed inset-x-0 bottom-0 z-[90] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-lg rounded-2xl border border-teal-800/10 bg-white p-3.5 shadow-2xl shadow-teal-950/20 ring-1 ring-black/5">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white">
                <Smartphone className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <p className="mr-auto text-[14px] font-extrabold leading-snug text-teal-950">
                    Adicionar {MARCA.nome} na área de trabalho
                  </p>
                  <button
                    type="button"
                    aria-label="Fechar"
                    onClick={dispensar}
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <p className="mt-1 text-[12px] leading-snug text-slate-600">
                  Autorize e fixe o ícone na tela inicial. Aí você abre como app e recebe avisos
                  quando o documento ficar pronto.
                </p>
                {ios && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
                    <Share className="mt-0.5 size-3.5 shrink-0" />
                    No iPhone: Safari → Compartilhar → <b>Adicionar à Tela de Início</b>
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={instalando}
                    onClick={() => void instalar()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-700 px-4 py-2.5 text-[13px] font-bold text-white disabled:opacity-60 sm:flex-none"
                  >
                    {podeInstalar ? (
                      <>
                        <Download className="size-3.5" /> Autorizar e instalar
                      </>
                    ) : (
                      <>
                        <Home className="size-3.5" /> Ver como adicionar
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={dispensar}
                    className="rounded-full px-3 py-2 text-[12px] font-medium text-slate-500"
                  >
                    Agora não
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {guia && <GuiaAppTelaInicial soModal forcar onFecharModal={() => setGuia(false)} />}
    </>
  );
}
