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

/** Upsells pagos removidos do checkout expresso — lista vazia de propósito. */
export const ADICIONAIS_PADRAO: Adicional[] = [];

/** Mensagem WhatsApp: paciente quer ajustar a prévia do atestado. */
export const MSG_WHATSAPP_CORRIGIR_ATESTADO =
  "Olá! O atestado não ficou como eu queria. Preciso que a médica corrija a prévia.";

/** Mensagem WhatsApp: finalizar pedido e pagar via Pix com a médica. */
export const MSG_WHATSAPP_FINALIZAR_PIX =
  "Olá! Gostaria de fazer o pagamento desse atestado. Meu pedido já está em Pendentes — pode localizar pelos dados abaixo, mandar o Pix e pedir o comprovante para validar. Se precisar alterar algo no atestado, falo por aqui mesmo.";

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

export const MSG_WHATSAPP_PERSONALIZADO = MSG_WHATSAPP_CORRIGIR_ATESTADO;

/** Monta texto de WhatsApp com dados do paciente para a médica achar rápido no CRM. */
export function mensagemWhatsappComDados(
  base: string,
  dados?: { nome?: string; cpf?: string; telefone?: string; codigo?: string } | null,
) {
  const linhas = [base.trim()];
  const nome = String(dados?.nome ?? "").trim();
  const cpf = String(dados?.cpf ?? "").trim();
  const telefone = String(dados?.telefone ?? "").trim();
  const codigo = String(dados?.codigo ?? "").trim();
  if (nome || cpf || telefone || codigo) {
    linhas.push("");
    if (codigo) linhas.push(`*Código:* ${codigo}`);
    if (nome) linhas.push(`*Nome:* ${nome}`);
    if (cpf) linhas.push(`*CPF:* ${cpf}`);
    if (telefone) linhas.push(`*Telefone:* ${telefone}`);
  }
  return linhas.join("\n");
}

const CHAVE_LEAD_WPP = "validdoc_lead_wpp_v1";

export function gravarLeadWhatsapp(dados: {
  nome?: string;
  cpf?: string;
  telefone?: string;
  codigo?: string;
}) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      CHAVE_LEAD_WPP,
      JSON.stringify({
        nome: String(dados.nome ?? "").trim().slice(0, 120),
        cpf: String(dados.cpf ?? "").trim().slice(0, 20),
        telefone: String(dados.telefone ?? "").trim().slice(0, 30),
        codigo: String(dados.codigo ?? "").trim().slice(0, 40),
      }),
    );
  } catch {
    /* ignore */
  }
}

export function lerLeadWhatsapp(): {
  nome: string;
  cpf: string;
  telefone: string;
  codigo: string;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHAVE_LEAD_WPP);
    if (!raw) return null;
    const j = JSON.parse(raw) as Record<string, unknown>;
    return {
      nome: String(j.nome ?? "").trim(),
      cpf: String(j.cpf ?? "").trim(),
      telefone: String(j.telefone ?? "").trim(),
      codigo: String(j.codigo ?? "").trim(),
    };
  } catch {
    return null;
  }
}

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
              // CID/QR/pacote não vendem mais no checkout expresso.
              .filter((a) => a.chave !== "cid" && a.chave !== "qr" && a.chave !== "pacote")
              .map((a) => ({ ...a, preco: Number(a.preco) })),
          );
      });
    return () => {
      ativo = false;
    };
  }, []);

  return itens.filter((a) => a.chave !== "cid" && a.chave !== "qr" && a.chave !== "pacote");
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
  { dias: 4, preco: 54.9 },
  { dias: 5, preco: 59.9 },
  { dias: 6, preco: 64.9 },
  { dias: 7, preco: 69.9 },
  { dias: 8, preco: 72.9 },
  { dias: 9, preco: 75.9 },
  { dias: 10, preco: 79.9 },
  { dias: 11, preco: 82.9 },
  { dias: 12, preco: 85.9 },
  { dias: 13, preco: 88.9 },
  { dias: 14, preco: 94.9 },
  { dias: 15, preco: 99.9 },
  { dias: 16, preco: 104.9 },
  { dias: 17, preco: 109.9 },
  { dias: 18, preco: 114.9 },
  { dias: 19, preco: 119.9 },
  { dias: 20, preco: 124.9 },
  { dias: 21, preco: 129.9 },
  { dias: 22, preco: 134.9 },
  { dias: 23, preco: 139.9 },
  { dias: 24, preco: 144.9 },
  { dias: 25, preco: 149.9 },
  { dias: 26, preco: 154.9 },
  { dias: 27, preco: 159.9 },
  { dias: 28, preco: 164.9 },
  { dias: 29, preco: 169.9 },
  { dias: 30, preco: 174.9 },
].map((p, i) => ({
  id: `padrao-${p.dias}`,
  rotulo: "",
  destaque: false,
  ordem: i + 1,
  visivel: true,
  ...p,
}));

/** Une preços do banco com a tabela padrão (1–30 dias) para não perder dias novos. */
function mesclarPrecosDias(db: PrecoDia[]): PrecoDia[] {
  const porDia = new Map<number, PrecoDia>();
  for (const p of PRECOS_PADRAO) porDia.set(p.dias, p);
  for (const p of db) {
    const dias = Number(p.dias);
    if (!Number.isFinite(dias) || dias < 1 || dias > 30) continue;
    porDia.set(dias, {
      ...p,
      dias,
      preco: Number(p.preco),
      ordem: dias,
      visivel: true,
    });
  }
  return [...porDia.values()].sort((a, b) => a.dias - b.dias);
}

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
        if (!ativo) return;
        if (data && data.length) {
          setItens(mesclarPrecosDias(data as unknown as PrecoDia[]));
        }
      });
    return () => {
      ativo = false;
    };
  }, []);

  return itens;
}
