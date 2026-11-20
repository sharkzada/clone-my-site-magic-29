import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type SiteConfig = {
  telefone: string;
  email: string;
  endereco: string;
  whatsapp_numero: string;
  whatsapp_pedidos: string;
  whatsapp_mensagem: string;
  avaliacoes_nota: number;
  avaliacoes_total: number;
  comunicado_ativo: boolean;
  comunicado_titulo: string;
  comunicado_texto: string;
  comunicado_dominio: string;
  comunicado_botao: string;
  rastreamento_ativo: boolean;
  gtm_id: string;
  ga_id: string;
  google_ads_id: string;
  google_ads_label: string;
  utmify_pixel_id: string;
  utmify_ativo: boolean;
  clarity_id: string;
  cid_para_todos: boolean;
  pagamento_pix_ativo: boolean;
};


export type Avaliacao = {
  id: string;
  nome: string;
  tempo: string;
  texto: string;
  nota: number;
  ordem: number;
  visivel: boolean;
};

export type Adicional = {
  id: string;
  chave: string;
  titulo: string;
  descricao: string;
  preco: number;
  tag: string;
  icone: string;
  ordem: number;
  visivel: boolean;
};

export const ADICIONAIS_PADRAO: Adicional[] = [
  {
    id: "qr",
    chave: "qr",
    titulo: "Verificação Digital com QR Code",
    descricao:
      "QR Code que permite à empresa verificar a autenticidade online. Ideal para RH rigoroso.",
    preco: 9.99,
    tag: "",
    icone: "qr",
    ordem: 1,
    visivel: true,
  },
  {
    id: "pacote",
    chave: "pacote",
    titulo: "Pacote 3 Atestados",
    descricao:
      "Compre 3 atestados pelo preço de 2. Os créditos ficam na sua conta para usar quando precisar.",
    preco: 39,
    tag: "ECONOMIZE R$19",
    icone: "plus",
    ordem: 2,
    visivel: true,
  },
];

export const CONFIG_PADRAO: SiteConfig = {
  telefone: "(21) 97924-0665",
  email: "contato@validqrcode.online",
  endereco: "Rua Maestro Cardim, 407 – Bela Vista, São Paulo – SP",
  whatsapp_numero: "5521979240665",
  whatsapp_pedidos: "5521979240665",
  whatsapp_mensagem:
    "Olá! Gostaria de solicitar um atestado médico online.",
  avaliacoes_nota: 4.9,
  avaliacoes_total: 1200,
  comunicado_ativo: true,
  comunicado_titulo: "COMUNICADO",
  comunicado_texto: "Cuidado com sites falsos.\nEste é o nosso site oficial.",
  comunicado_dominio: "validqrcode.online",
  comunicado_botao: "Entendi, continuar",

  rastreamento_ativo: true,
  gtm_id: "GTM-NRZVKD3Z",
  ga_id: "",
  google_ads_id: "AW-18581535035",
  google_ads_label: "WOHTCLb6t7sdELvyrpxF",
  utmify_pixel_id: "",
  utmify_ativo: false,
  clarity_id: "zglqwnpj92",
  cid_para_todos: true,
  pagamento_pix_ativo: true,
};


/** Mensagem padrão do botão "Iniciar atendimento" → WhatsApp. */
export const MSG_WHATSAPP_ATENDIMENTO =
  "Olá! Gostaria de solicitar um atendimento médico online.";

export const MSG_WHATSAPP_ENCAMINHAMENTO =
  "Olá! Gostaria de solicitar um encaminhamento médico para especialista.";

export const MSG_WHATSAPP_EXAMES =
  "Olá! Gostaria de solicitar exames laboratoriais ou de imagem.";

export const MSG_WHATSAPP_PERSONALIZADO =
  "Olá! Preciso de um atestado personalizado (ou a prévia não ficou correta). Quero falar com a equipe — valor a consultar.";

export function linkWhatsapp(config: SiteConfig) {
  const numero = config.whatsapp_numero.replace(/\D/g, "");
  return `https://wa.me/${numero}?text=${encodeURIComponent(config.whatsapp_mensagem)}`;
}

/** WhatsApp da doutora para atendimento humano (DDD 21). */
export function linkWhatsappAtendimento(config: SiteConfig, texto?: string) {
  const numero = (config.whatsapp_numero || "5521979240665").replace(/\D/g, "");
  const msg = texto?.trim() || MSG_WHATSAPP_ATENDIMENTO;
  return `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
}

export function abrirWhatsappAtendimento(config: SiteConfig, texto?: string) {
  if (typeof window === "undefined") return;
  window.open(linkWhatsappAtendimento(config, texto), "_blank", "noopener,noreferrer");
}

export function formatarTotal(n: number) {
  return n.toLocaleString("pt-BR");
}

export function useSiteConfig() {
  const [config, setConfig] = useState<SiteConfig>(CONFIG_PADRAO);

  useEffect(() => {
    let ativo = true;
    void supabase
      .from("site_config")
      .select("*")
      .maybeSingle()
      .then(({ data }) => {
        if (!ativo || !data) return;
        const row = data as Partial<SiteConfig>;
        setConfig({
          ...CONFIG_PADRAO,
          ...row,
          // Se o banco ainda não tem ID, usa o padrão do código.
          clarity_id: String(row.clarity_id ?? "").trim() || CONFIG_PADRAO.clarity_id,
          google_ads_id: String(row.google_ads_id ?? "").trim() || CONFIG_PADRAO.google_ads_id,
          google_ads_label:
            String(row.google_ads_label ?? "").trim() || CONFIG_PADRAO.google_ads_label,
        });
      });
    return () => {
      ativo = false;
    };
  }, []);

  return config;
}

export function useAvaliacoes(fallback: Omit<Avaliacao, "id" | "nota" | "ordem" | "visivel">[]) {
  const [itens, setItens] = useState(fallback);

  useEffect(() => {
    let ativo = true;
    void supabase
      .from("avaliacoes")
      .select("nome,tempo,texto")
      .eq("visivel", true)
      .order("ordem", { ascending: true })
      .then(({ data }) => {
        if (ativo && data && data.length) setItens(data as typeof fallback);
      });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return itens;
}

export function useAdicionais() {
  const [itens, setItens] = useState<Adicional[]>(ADICIONAIS_PADRAO);

  useEffect(() => {
    let ativo = true;
    void supabase
      .from("adicionais")
      .select("*")
      .eq("visivel", true)
      .order("ordem", { ascending: true })
      .then(({ data }) => {
        if (ativo && data && data.length)
          setItens(
            (data as unknown as Adicional[])
              // CID é obrigatório no atestado — não vende mais como adicional.
              .filter((a) => a.chave !== "cid")
              .map((a) => ({ ...a, preco: Number(a.preco) })),
          );
      });
    return () => {
      ativo = false;
    };
  }, []);

  return itens.filter((a) => a.chave !== "cid");
}

export type PrecoDia = {
  id: string;
  dias: number;
  preco: number;
  rotulo: string;
  destaque: boolean;
  ordem: number;
  visivel: boolean;
};

export const PRECOS_PADRAO: PrecoDia[] = [
  { dias: 1, preco: 39.9 },
  { dias: 2, preco: 42.9 },
  { dias: 3, preco: 49.9 },
  { dias: 5, preco: 59.9 },
  { dias: 7, preco: 69.9 },
  { dias: 10, preco: 79.9 },
  { dias: 14, preco: 99.9 },
  { dias: 15, preco: 89.9 },
].map((p, i) => ({
  id: `padrao-${p.dias}`,
  rotulo: "",
  destaque: false,
  ordem: i + 1,
  visivel: true,
  ...p,
}));

export function usePrecosDias() {
  const [itens, setItens] = useState<PrecoDia[]>(PRECOS_PADRAO);

  useEffect(() => {
    let ativo = true;
    void supabase
      .from("precos_dias")
      .select("*")
      .eq("visivel", true)
      .order("ordem", { ascending: true })
      .then(({ data }) => {
        if (ativo && data && data.length)
          setItens(
            (data as unknown as PrecoDia[]).map((p) => ({
              ...p,
              preco: Number(p.preco),
              dias: Number(p.dias),
            })),
          );
      });
    return () => {
      ativo = false;
    };
  }, []);

  return itens;
}
