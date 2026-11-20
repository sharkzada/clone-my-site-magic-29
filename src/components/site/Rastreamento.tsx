import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useSiteConfig, type SiteConfig } from "@/lib/site-config";
import { useConsentimento } from "@/lib/consentimento";
import { ePortalConsulta } from "@/lib/portal-consulta";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    pixelId?: string;
  }
}

/** Tag do Google Ads (arquivo "Tag do Google.txt"). */
export const GOOGLE_ADS_CONTATO = {
  id: "AW-18581535035",
  /** Snippet de evento Contato (arquivo "Snippet de evento - Contato.txt"). */
  label: "WOHTCLb6t7sdELvyrpxF",
} as const;

/**
 * Conversão Visualização de página
 * (arquivo "Snippet de evento - Visualização de página.txt").
 */
export const GOOGLE_ADS_PAGE_VIEW = {
  id: "AW-18565130699",
  label: "etF5CL7F8bodEMvTxZRF",
} as const;

/** Google tag / GTM (arquivo "Tag do Google (1).txt"). */
export const GOOGLE_TAG_GTM = "GTM-NRZVKD3Z" as const;

function carregarScript(src: string, atributos: Record<string, string> = {}) {
  if (document.querySelector(`script[data-rastreio="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  s.dataset["rastreio"] = src;
  for (const [k, v] of Object.entries(atributos)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

/**
 * Instala a tag do Google exatamente como no painel do Ads:
 * gtag/js?id=AW-… + dataLayer + gtag('config', 'AW-…')
 */
function instalarTagGoogleAds(id: string) {
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
    window.gtag("js", new Date());
  }
  carregarScript(`https://www.googletagmanager.com/gtag/js?id=${id}`);
  window.gtag("config", id);
}

function iniciarGtag(id: string) {
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
    window.gtag("js", new Date());
  }
  window.gtag("config", id);
}

/** Dispara um evento para o Google (GA4 / Google Ads). */
export function eventoGoogle(nome: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  // Garante gtag mesmo se o visitante clicou antes do useEffect carregar a tag.
  if (!window.gtag) {
    instalarTagGoogleAds(GOOGLE_ADS_CONTATO.id);
  }
  window.gtag?.("event", nome, params);
}

/** Dispara a conversão configurada no painel (ex.: compra Pix), se houver. */
export function conversaoGoogleAds(config: SiteConfig, valor: number) {
  if (!config.rastreamento_ativo || !config.google_ads_id || !config.google_ads_label) return;
  eventoGoogle("conversion", {
    send_to: `${config.google_ads_id}/${config.google_ads_label}`,
    value: valor,
    currency: "BRL",
  });
}

/**
 * Snippet de evento Contato — cliques WhatsApp
 * (atendimento / encaminhamento / solicitação de exame).
 */
export function conversaoContatoWhatsApp(_config?: SiteConfig | null) {
  eventoGoogle("conversion", {
    send_to: `${GOOGLE_ADS_CONTATO.id}/${GOOGLE_ADS_CONTATO.label}`,
    value: 1.0,
    currency: "BRL",
  });
}

/**
 * Snippet de evento Visualização de página
 * (arquivo "Snippet de evento - Visualização de página.txt").
 */
export function conversaoVisualizacaoPagina() {
  if (!window.gtag) {
    instalarTagGoogleAds(GOOGLE_ADS_PAGE_VIEW.id);
  } else {
    iniciarGtag(GOOGLE_ADS_PAGE_VIEW.id);
  }
  eventoGoogle("conversion", {
    send_to: `${GOOGLE_ADS_PAGE_VIEW.id}/${GOOGLE_ADS_PAGE_VIEW.label}`,
    value: 1.0,
    currency: "BRL",
  });
}

export function Rastreamento() {
  const config = useSiteConfig();
  const { consentimento } = useConsentimento();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const portalConsulta = useRouterState({
    select: (s) => ePortalConsulta(s.location.pathname),
  });

  useEffect(() => {
    // Estabelecimento lendo QR: sem ads/analytics do site comercial.
    if (portalConsulta) return;

    if (!consentimento || !config.rastreamento_ativo) return;

    // Tag Google Ads Contato (AW-18581535035) — arquivo "Tag do Google.txt".
    if (consentimento.marketing) {
      instalarTagGoogleAds(GOOGLE_ADS_CONTATO.id);
      instalarTagGoogleAds(GOOGLE_ADS_PAGE_VIEW.id);
      const adsExtra = (config.google_ads_id || "").trim();
      if (
        adsExtra &&
        adsExtra !== GOOGLE_ADS_CONTATO.id &&
        adsExtra !== GOOGLE_ADS_PAGE_VIEW.id
      ) {
        iniciarGtag(adsExtra);
      }
    }

    // Google tag GTM-NRZVKD3Z — arquivo "Tag do Google (1).txt" (gtag.js, não gtm.js).
    if (consentimento.analytics) {
      const gtm = (config.gtm_id || GOOGLE_TAG_GTM).trim() || GOOGLE_TAG_GTM;
      carregarScript(`https://www.googletagmanager.com/gtag/js?id=${gtm}`);
      iniciarGtag(gtm);
    }

    if (consentimento.analytics && config.ga_id) {
      carregarScript(`https://www.googletagmanager.com/gtag/js?id=${config.ga_id}`);
      iniciarGtag(config.ga_id);
    }

    if (consentimento.analytics && config.clarity_id) {
      const w = window as Window & { clarity?: { q?: unknown[] } & ((...a: unknown[]) => void) };
      if (!w.clarity) {
        const fila: unknown[] = [];
        const clarity = ((...args: unknown[]) => {
          fila.push(args);
        }) as { q?: unknown[] } & ((...a: unknown[]) => void);
        clarity.q = fila;
        w.clarity = clarity;
      }
      carregarScript(`https://www.clarity.ms/tag/${config.clarity_id}`);
    }

    if (consentimento.marketing && config.utmify_ativo && config.utmify_pixel_id) {
      window.pixelId = config.utmify_pixel_id;
      carregarScript("https://cdn.utmify.com.br/scripts/pixel/pixel.js");
      carregarScript("https://cdn.utmify.com.br/scripts/utms/latest.js", {
        "data-utmify-prevent-xcod-sck": "",
        "data-utmify-prevent-subids": "",
      });
    }
  }, [config, consentimento, portalConsulta]);

  // Visualização de página — dispara a cada rota do site comercial.
  useEffect(() => {
    if (portalConsulta) return;
    if (!consentimento?.marketing || !config.rastreamento_ativo) return;
    conversaoVisualizacaoPagina();
  }, [pathname, consentimento, config.rastreamento_ativo, portalConsulta]);

  return null;
}
