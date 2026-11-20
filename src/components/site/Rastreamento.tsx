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

function carregarScript(src: string, atributos: Record<string, string> = {}) {
  if (document.querySelector(`script[data-rastreio="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  s.dataset["rastreio"] = src;
  for (const [k, v] of Object.entries(atributos)) s.setAttribute(k, v);
  document.head.appendChild(s);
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
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("event", nome, params);
}

/** Conversão "Contato" (clique WhatsApp: atendimento / encaminhamento / exames). */
export const GOOGLE_ADS_CONTATO = {
  id: "AW-18581535035",
  label: "WOHTCLb6t7sdELvyrpxF",
} as const;

/** Dispara a conversão configurada no Google Ads (se houver). */
export function conversaoGoogleAds(config: SiteConfig, valor: number) {
  if (!config.rastreamento_ativo || !config.google_ads_id || !config.google_ads_label) return;
  eventoGoogle("conversion", {
    send_to: `${config.google_ads_id}/${config.google_ads_label}`,
    value: valor,
    currency: "BRL",
  });
}

/**
 * Conversão de clique no WhatsApp (menu flutuante / Iniciar atendimento).
 * Usa o rótulo Contato do Google Ads; fallback hard-coded se o painel ainda estiver vazio.
 */
export function conversaoContatoWhatsApp(config?: SiteConfig | null) {
  if (config && !config.rastreamento_ativo) return;
  const id = (config?.google_ads_id || "").trim() || GOOGLE_ADS_CONTATO.id;
  const label = (config?.google_ads_label || "").trim() || GOOGLE_ADS_CONTATO.label;
  eventoGoogle("conversion", {
    send_to: `${id}/${label}`,
    value: 1.0,
    currency: "BRL",
  });
}

export function Rastreamento() {
  const config = useSiteConfig();
  const { consentimento } = useConsentimento();
  const portalConsulta = useRouterState({
    select: (s) => ePortalConsulta(s.location.pathname),
  });

  useEffect(() => {
    // Estabelecimento lendo QR: sem ads/analytics do site comercial.
    if (portalConsulta || !config.rastreamento_ativo || !consentimento) return;

    // Analytics e publicidade só carregam com o consentimento do visitante (LGPD).
    if (consentimento.analytics && config.gtm_id) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      carregarScript(`https://www.googletagmanager.com/gtm.js?id=${config.gtm_id}`);
    }

    const adsId =
      consentimento.marketing
        ? (config.google_ads_id || "").trim() || GOOGLE_ADS_CONTATO.id
        : "";
    const idsGtag = [
      consentimento.analytics ? config.ga_id : "",
      adsId,
    ].filter(Boolean);
    if (idsGtag.length) {
      carregarScript(`https://www.googletagmanager.com/gtag/js?id=${idsGtag[0]}`);
      idsGtag.forEach(iniciarGtag);
    }

    // Microsoft Clarity (mapas de calor e gravações) — cookie de análise.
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

  return null;
}
