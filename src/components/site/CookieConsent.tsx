import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Cookie, X } from "lucide-react";
import {
  EVENTO_ABRIR_PREFERENCIAS,
  lerConsentimento,
  salvarConsentimento,
} from "@/lib/consentimento";
import { ePortalConsulta } from "@/lib/portal-consulta";
import { ehPaginaInstitucional } from "@/lib/pagina-institucional";

export function CookieConsent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const emConsultaClinica = ePortalConsulta(pathname);
  const institucional = ehPaginaInstitucional(pathname);
  const [visivel, setVisivel] = useState(false);
  const [abertoManual, setAbertoManual] = useState(false);
  const [detalhes, setDetalhes] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(true);

  useEffect(() => {
    const atual = lerConsentimento();
    // Em páginas institucionais não força o banner; só na home / demais rotas.
    if (!atual && !institucional) {
      setVisivel(true);
    } else if (atual) {
      setAnalytics(atual.analytics);
      setMarketing(atual.marketing);
    }
    const abrir = () => {
      const salvo = lerConsentimento();
      setAnalytics(salvo?.analytics ?? true);
      setMarketing(salvo?.marketing ?? true);
      setDetalhes(true);
      setAbertoManual(true);
      setVisivel(true);
    };
    window.addEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);
  }, [institucional]);

  // Auto-banner some em institucional; "Gerenciar cookies" do rodapé ainda abre.
  if (!visivel || emConsultaClinica || (institucional && !abertoManual)) return null;

  function decidir(escolha: { analytics: boolean; marketing: boolean }) {
    salvarConsentimento(escolha);
    setVisivel(false);
    setAbertoManual(false);
    setDetalhes(false);
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] p-3 sm:p-5">
      <div className="mx-auto max-w-[1000px] rounded-2xl border border-border bg-background p-5 shadow-2xl sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Cookie className="size-5 text-primary" />
          </span>
          <div className="flex-1">
            <h2 className="text-base font-bold">Sua privacidade é levada a sério</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Usamos cookies necessários para o funcionamento do site e, com a sua autorização,
              cookies de análise e de publicidade para melhorar a sua experiência. Você pode aceitar,
              recusar ou escolher o que permitir — conforme a Lei Geral de Proteção de Dados (Lei nº
              13.709/2018).{" "}
              <Link to="/cookies" className="font-semibold text-primary underline">
                Política de Cookies
              </Link>{" "}
              ·{" "}
              <Link to="/privacidade" className="font-semibold text-primary underline">
                Política de Privacidade
              </Link>
            </p>
          </div>
          <button
            aria-label="Fechar e recusar cookies opcionais"
            onClick={() => decidir({ analytics: false, marketing: false })}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        {detalhes && (
          <div className="mt-5 space-y-3">
            <Categoria
              titulo="Cookies necessários"
              descricao="Essenciais para navegação, segurança e envio do formulário. Não podem ser desativados."
              ativo
              travado
            />
            <Categoria
              titulo="Cookies de análise"
              descricao="Ajudam a entender como o site é usado (Google Analytics), de forma agregada."
              ativo={analytics}
              onChange={setAnalytics}
            />
            <Categoria
              titulo="Cookies de publicidade"
              descricao="Medem campanhas e conversões (Google Ads, UTMify) para mostrar anúncios relevantes."
              ativo={marketing}
              onChange={setMarketing}
            />
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={() => setDetalhes((v) => !v)}
            className="rounded-full border border-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-surface"
          >
            {detalhes ? "Ocultar opções" : "Personalizar"}
          </button>
          <button
            onClick={() => decidir({ analytics: false, marketing: false })}
            className="rounded-full border border-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-surface"
          >
            Recusar opcionais
          </button>
          {detalhes ? (
            <button
              onClick={() => decidir({ analytics, marketing })}
              className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
            >
              Salvar preferências
            </button>
          ) : (
            <button
              onClick={() => decidir({ analytics: true, marketing: true })}
              className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
            >
              Aceitar todos
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Categoria({
  titulo,
  descricao,
  ativo,
  travado,
  onChange,
}: {
  titulo: string;
  descricao: string;
  ativo: boolean;
  travado?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border border-border p-4 ${travado ? "opacity-70" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        checked={ativo}
        disabled={travado}
        onChange={(e) => onChange?.(e.target.checked)}
        className="mt-1 size-4 accent-[var(--primary)]"
      />
      <span>
        <span className="block text-sm font-semibold">{titulo}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
          {descricao}
        </span>
      </span>
    </label>
  );
}
